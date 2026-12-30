import type { NasTableAnswer, NasTableRequest, NasTableSortKey } from '@naswerks/ui-kit/table/source';
import { answered, variablesOf } from './query';

/** What `cursorRows` sends: cursor paging, and a filter and a sort as a HotChocolate server reads them. */
export interface NasCursorVariables {
  /** How many rows to return. */
  readonly first: number;
  /** The cursor to read on from, or `null` for the start of the list. */
  readonly after: string | null;
  /** The filter, or `null` when there is none. */
  readonly where: unknown;
  /** The sort, or `null` when there is none. */
  readonly order: unknown;
}

/** What your `run` function returns to `cursorRows`: a connection. */
export interface NasCursorPage<Row> {
  /** The rows of the page. */
  readonly nodes?: readonly Row[] | null;
  /** The rows of the page, each with its cursor. They are read when there are no `nodes`. */
  readonly edges?: readonly { readonly node: Row; readonly cursor?: string | null }[] | null;
  /** The cursor after the last row of the page, and whether more rows follow. */
  readonly pageInfo?: { readonly endCursor?: string | null; readonly hasNextPage?: boolean | null } | null;
  /** The number of rows in the whole list. Leave it out if you don't know it. */
  readonly totalCount?: number | null;
}

/** The options for `cursorRows`. */
export interface NasCursorRowsOptions<Row, F = unknown> {
  /**
   * Runs your query with these variables and returns its connection. Return `{ denied: true }` if the user has no access. The
   * third argument is the request of the table source.
   */
  run(
    variables: NasCursorVariables,
    signal: AbortSignal,
    request: NasTableRequest<F, unknown>,
  ): Promise<NasCursorPage<Row> | { readonly denied: true; readonly reason?: string } | null | undefined>;
  /**
   * Returns the `where` variable for the filter. By default, a filter with one value per column is sent: a text as `contains`, a
   * list as `in`, a range as `gte` and `lte`, and a number or boolean as `eq`.
   */
  where?(filter: F): unknown;
  /** Returns the `order` variable for the sort. By default, each sort key is sent as `{ [key]: 'ASC' }` or `{ [key]: 'DESC' }`. */
  order?(sort: readonly NasTableSortKey[]): unknown;
}

/** A read on its way: the rows it asks for, and a promise that settles once its answer, or its failure, is in. */
interface Reading {
  readonly start: number;
  readonly end: number;
  readonly done: Promise<void>;
}

/** What is known of one list under one sort and filter. */
interface Trail {
  /** The cursor that stands after each number of rows read. After none it is `null`, the start of the list. */
  readonly after: Map<number, string | null>;
  /** The reads on their way. */
  readonly out: Set<Reading>;
}

/** One page as it landed: its rows, the total, and whether the server said more rows follow (`null` when it did not say). */
interface Landed<Row> {
  readonly rows: readonly Row[];
  readonly total: number | null;
  readonly more: boolean | null;
}

/** A value as a text that is the same for the same content, in whatever order the keys of its objects were written. */
function written(value: unknown): string {
  return JSON.stringify(value, (_key, held: unknown) => {
    if (typeof held === 'bigint') return `${held}n`;
    if (held instanceof Map || held instanceof Set) return [...held];
    if (typeof held !== 'object' || held === null || Array.isArray(held)) return held;
    return Object.fromEntries(Object.entries(held).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  });
}

// A loader over a GraphQL connection, for `tableSource({ mode: 'append', load: cursorRows({ run }) })`. A table source asks by
// place (rows from `start`), and a connection answers by cursor, so this keeps the cursor that stands after each number of rows it
// has read: after none `null`, after a page its `endCursor`, and after each row its edge's cursor where the edges carry one. A
// request reads `count` rows from the cursor that stands after `start` rows. With no cursor there, it first reads on from the
// nearest one before, at most `count` rows a time, for the cursor alone.
//
// The cursors are of one list in one order. They are all given up when the sort, the filter or the variables written from them
// differ from the ones they were read under, at whatever place the request starts. The children of each row are a list of their
// own, with cursors of their own.
//
// Nothing in a request says that its source was reset: the first page after a `reset()` and a refresh from the top are the same
// request. So the cursors outlive a reset under the same sort and filter. A source in append mode reads its pages in order from
// there, and each cursor is written again before a page starts from it. A source in pages mode that jumps to a later page starts
// from the cursor kept for that page.
//
// A cursor may name a row and not a place: after a row is added or taken away before it, the cursor kept for a place stands one
// row off. A source refreshes several pages at once, so each page is first read from the cursor on hand, with the others. A page
// then waits for the reads that were on their way for the rows before it, and when one of them brought another cursor for its
// first row, it is read once more from that one. Pages read at once therefore join as if read one after another: no row between
// two of them is passed over or answered twice. A server whose cursors are places never brings another cursor, and no page is
// read twice.
/**
 * Returns a `load` function for `tableSource` that reads a GraphQL connection, paged with `first` and `after`.
 *
 * `run` runs your query with your own client and returns its connection. The rows are its `nodes`, or the `node` of each of its
 * `edges`, and the total is its `totalCount`. Select `pageInfo { endCursor }` or the `cursor` of each edge, because the next page
 * is read from there. Pass the abort signal on to your client. If `run` returns `null` or `undefined`, the request fails, so the
 * table shows an error and not an empty list.
 *
 * Use it with a table source in `append` mode, which reads the pages in order. The cursors are kept until the sort or the filter
 * changes. A jump to a page whose cursor isn't known yet costs one request for each page on the way, and each of them calls `run`.
 *
 * Without `where`, a filter with one value per column is sent as a HotChocolate filter: a text as `{ contains }`, a list as
 * `{ in }`, a range (`{ from, to }`) as `{ gte, lte }`, a number or boolean as `{ eq }`, joined by `and` when there are several. A column with any other kind of value fails
 * the request. A filter of any other shape, such as a search text, is sent as `null`, so pass `where` to map it. Without `order`,
 * the sort is sent as `[{ name: 'ASC' }]`, or `null` when there is none.
 *
 * A request for the children of a row has a `parentKey`, which is not sent. `run` gets the request as its third argument, so add
 * your own variable for it there.
 */
export function cursorRows<Row, F = unknown>(
  options: NasCursorRowsOptions<Row, F>,
): (request: NasTableRequest<F, unknown>) => Promise<NasTableAnswer<Row>> {
  /** What the cursors on hand were read under: the sort, the filter and the variables written from them. */
  let question = '';
  /** Each list's cursors, by the row it is the children of; the list's own under `undefined`. */
  let trails = new Map<unknown, Trail>();

  return async (request) => {
    const { signal, count } = request;
    signal.throwIfAborted();
    const { where, order } = variablesOf(options, request);
    const asked = written([request.sort, request.filter, where, order]);
    if (asked !== question) {
      question = asked;
      trails = new Map();
    }
    const trail = trails.get(request.parentKey) ?? { after: new Map<number, string | null>([[0, null]]), out: new Set<Reading>() };
    trails.set(request.parentKey, trail);
    const start = Math.max(0, request.start);

    // Everything up to here runs before the first wait, so of two requests made in one turn the second finds the first on its way.
    const before = [...trail.out].filter((reading) => reading.start < start && start <= reading.end).map((reading) => reading.done);
    let settle!: () => void;
    const reading: Reading = { start, end: start + count, done: new Promise<void>((done) => (settle = done)) };
    trail.out.add(reading);

    /** Waits for the reads that were on their way for the rows before this one's first. */
    const landed = async (): Promise<void> => {
      await Promise.all(before);
      signal.throwIfAborted();
    };

    /** Reads `first` rows from the cursor that stands after `at` rows, and keeps every cursor the answer carries. */
    const read = async (at: number, first: number): Promise<Landed<Row> | { readonly denied: true; readonly reason?: string }> => {
      signal.throwIfAborted();
      const after = trail.after.get(at);
      if (after === undefined) {
        throw new Error('The connection carries no cursor to read on from: select `pageInfo { endCursor }` or `edges { cursor }`.');
      }
      const page = answered(await options.run({ first, after, where, order }, signal, request));
      if ('denied' in page) return page;
      const rows = page.nodes ?? page.edges?.map((edge) => edge.node) ?? [];
      page.edges?.forEach((edge, i) => {
        if (typeof edge.cursor === 'string') trail.after.set(at + i + 1, edge.cursor);
      });
      const end = page.pageInfo?.endCursor;
      if (rows.length > 0 && typeof end === 'string') trail.after.set(at + rows.length, end);
      return { rows, total: page.totalCount ?? null, more: page.pageInfo?.hasNextPage ?? null };
    };

    try {
      let at = start;
      if (!trail.after.has(start)) {
        // The cursor it starts from is not on hand. A read on its way may bring it: that read is waited for, not sent a second time.
        await landed();
        // Then the walk starts from the nearest place before it that a cursor is kept for.
        at = 0;
        for (const held of trail.after.keys()) if (held <= start && held > at) at = held;
      }
      while (at < start) {
        const first = Math.min(start - at, count);
        const step = await read(at, first);
        if ('denied' in step) return step;
        at += step.rows.length;
        // The list ends before the first row asked for, or with the row before it.
        if (step.rows.length === 0 || step.more === false || (step.more === null && step.rows.length < first)) {
          return { rows: [], total: step.total };
        }
      }
      const from = trail.after.get(start);
      let page = await read(start, count);
      if (before.length > 0 && !('denied' in page)) {
        await landed();
        if (trail.after.get(start) !== from) page = await read(start, count);
      }
      return 'denied' in page ? page : { rows: page.rows, total: page.total };
    } finally {
      trail.out.delete(reading);
      settle();
    }
  };
}

import type { NasTableAnswer, NasTableRequest, NasTableSortKey } from '@naswerks/ui-kit/table/source';
import { answered, variablesOf } from './query';

/** What `offsetRows` sends: offset paging, a filter and a sort, as a HotChocolate server reads them. */
export interface NasOffsetVariables {
  /** How many rows to skip. */
  readonly skip: number;
  /** How many rows to return. */
  readonly take: number;
  /** The filter, or `null` when there is none. */
  readonly where: unknown;
  /** The sort, or `null` when there is none. */
  readonly order: unknown;
}

/** What your `run` function returns to `offsetRows`: the rows of one page, and the number of rows in the whole list. */
export interface NasOffsetPage<Row> {
  /** The rows of the page. */
  readonly items?: readonly Row[] | null;
  /** The number of rows in the whole list. Leave it out if you don't know it. */
  readonly totalCount?: number | null;
}

/** The options for `offsetRows`. */
export interface NasOffsetRowsOptions<Row, F = unknown> {
  /**
   * Runs your query with these variables and returns its field. Return `{ denied: true }` if the user has no access. The third
   * argument is the request of the table source.
   */
  run(
    variables: NasOffsetVariables,
    signal: AbortSignal,
    request: NasTableRequest<F, unknown>,
  ): Promise<NasOffsetPage<Row> | { readonly denied: true; readonly reason?: string } | null | undefined>;
  /**
   * Returns the `where` variable for the filter. By default, a filter with one value per column is sent: a text as `contains`, a
   * list as `in`, a range as `gte` and `lte`, and a number or boolean as `eq`.
   */
  where?(filter: F): unknown;
  /** Returns the `order` variable for the sort. By default, each sort key is sent as `{ [key]: 'ASC' }` or `{ [key]: 'DESC' }`. */
  order?(sort: readonly NasTableSortKey[]): unknown;
}

// A loader over a GraphQL field that pages by offset, for `tableSource({ load: offsetRows({ run }) })`. It imports no GraphQL
// library and no HTTP client: the page's `run` sends the query with whatever the page uses, and this only writes the variables and
// reads the answer. A request that was aborted is refused with the signal's reason before `run` is called. `parentKey` becomes no
// variable, since no server names it alike: `run` reads it from the request.
/**
 * Returns a `load` function for `tableSource` that reads a GraphQL field paged with `skip` and `take`.
 *
 * `run` runs your query with your own client and returns its field: the rows in `items` and the total in `totalCount`. Pass the
 * abort signal on to your client. If `run` returns `null` or `undefined`, the request fails, so the table shows an error and not an
 * empty list.
 *
 * Without `where`, a filter with one value per column is sent as a HotChocolate filter: a text as `{ contains }`, a list as
 * `{ in }`, a range (`{ from, to }`) as `{ gte, lte }`, a number or boolean as `{ eq }`, joined by `and` when there are several. A column with any other kind of value fails
 * the request. A filter of any other shape, such as a search text, is sent as `null`, so pass `where` to map it. Without `order`,
 * the sort is sent as `[{ name: 'ASC' }]`, or `null` when there is none.
 *
 * A request for the children of a row has a `parentKey`, which is not sent. `run` gets the request as its third argument, so add
 * your own variable for it there.
 */
export function offsetRows<Row, F = unknown>(
  options: NasOffsetRowsOptions<Row, F>,
): (request: NasTableRequest<F, unknown>) => Promise<NasTableAnswer<Row>> {
  return async (request) => {
    request.signal.throwIfAborted();
    const variables = { skip: Math.max(0, request.start), take: request.count, ...variablesOf(options, request) };
    const page = answered(await options.run(variables, request.signal, request));
    if ('denied' in page) return page;
    return { rows: page.items ?? [], total: page.totalCount ?? null };
  };
}

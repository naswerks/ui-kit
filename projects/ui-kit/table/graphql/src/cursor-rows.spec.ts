import { tableSource, type NasTableAnswer, type NasTableRequest, type NasTableSortKey } from '@naswerks/ui-kit/table/source';
import { cursorRows, type NasCursorPage, type NasCursorVariables } from './cursor-rows';

interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
  readonly age: number;
  readonly active: boolean;
}

/** A filter of one value per column, as a column's filter slot writes it. */
type Columns = Readonly<Record<string, unknown>>;

const TEAMS = ['North', 'South', 'East'] as const;

/** `count` people. Their names sort as their places do; their teams, ages and whether they are active go round. */
const people = (count: number): Person[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Person ${String(i).padStart(2, '0')}`,
    team: TEAMS[i % 3]!,
    age: 20 + ((i * 7) % 40),
    active: i % 2 === 0,
  }));

const ids = (rows: readonly Person[]): string[] => rows.map((row) => row.id);

/** Whether a row passes a `where` as a server reads one: `and`, and `contains`, `in` and `eq` on a field. */
function passes(row: Person, where: unknown): boolean {
  if (where === null || where === undefined) return true;
  return Object.entries(where as Record<string, unknown>).every(([key, test]) => {
    if (key === 'and') return (test as unknown[]).every((part) => passes(row, part));
    const cell = row[key as keyof Person];
    const { contains, in: among, eq } = test as { contains?: string; in?: unknown[]; eq?: unknown };
    if (contains !== undefined) return String(cell).toLowerCase().includes(contains.toLowerCase());
    if (among !== undefined) return among.includes(cell);
    return cell === eq;
  });
}

/** The rows in an `order` as a server reads one. Rows that tie keep the order of the list. */
function inOrder(rows: readonly Person[], order: unknown): Person[] {
  const keys = ((order as Record<string, 'ASC' | 'DESC'>[] | null) ?? []).map((key) => Object.entries(key)[0]!);
  return [...rows].sort((a, b) => {
    for (const [field, dir] of keys) {
      const x = a[field as keyof Person] as string | number;
      const y = b[field as keyof Person] as string | number;
      if (x !== y) return (x < y ? -1 : 1) * (dir === 'ASC' ? 1 : -1);
    }
    return 0;
  });
}

/** How many rows of a list stand before the place a cursor names. */
function placeOf(all: readonly Person[], after: string | null): number {
  if (after === null) return 0;
  const [kind, value] = after.split(':');
  if (kind === 'at') return Number(value);
  const at = all.findIndex((row) => row.id === value);
  if (at < 0) throw new Error(`the cursor ${after} names no row of the list`);
  return at + 1;
}

/**
 * A server that pages by cursor over a list a test may change. Its cursors name the row they stand after (`row`), or the number of
 * rows before them (`place`). Its connection carries `nodes`, `edges` with a cursor each, or `bare edges` with none, and its total
 * unless `counts` is off. `asked` holds every set of variables it was sent.
 */
function cursorServer(
  rows: readonly Person[],
  made: { cursors?: 'row' | 'place'; shape?: 'nodes' | 'edges' | 'bare edges'; counts?: boolean } = {},
) {
  const { cursors = 'row', shape = 'nodes', counts = true } = made;
  const server = {
    list: [...rows],
    asked: [] as NasCursorVariables[],
    run: async (variables: NasCursorVariables): Promise<NasCursorPage<Person>> => {
      server.asked.push(variables);
      const all = inOrder(
        server.list.filter((row) => passes(row, variables.where)),
        variables.order,
      );
      const from = placeOf(all, variables.after);
      const nodes = all.slice(from, from + variables.first);
      const cursor = (i: number): string => (cursors === 'place' ? `at:${from + i + 1}` : `after:${nodes[i]!.id}`);
      const pageInfo = { endCursor: nodes.length > 0 ? cursor(nodes.length - 1) : null, hasNextPage: from + nodes.length < all.length };
      const total = counts ? { totalCount: all.length } : {};
      if (shape === 'nodes') return { nodes, pageInfo, ...total };
      return { edges: nodes.map((node, i) => (shape === 'edges' ? { node, cursor: cursor(i) } : { node })), pageInfo, ...total };
    },
  };
  return server;
}

/** The `first` and the `after` of every request a server was sent, in order. */
const reads = (server: { readonly asked: readonly NasCursorVariables[] }) => server.asked.map(({ first, after }) => [first, after]);

/** A request as the source sends one: the first ten rows, no sort, no filter, not aborted, unless the test says otherwise. */
function request<F = undefined>(over: Partial<NasTableRequest<F, string>> = {}): NasTableRequest<F, string> {
  return { start: 0, count: 10, sort: [], signal: new AbortController().signal, ...over } as NasTableRequest<F, string>;
}

/** An answer's rows and total; an answer that refuses is none a test here reads. */
function page<Row>(answer: NasTableAnswer<Row>): { readonly rows: readonly Row[]; readonly total: number | null } {
  if ('denied' in answer) throw new Error('the loader refused');
  return answer;
}

/** Lets every answered promise settle. */
const settle = () => new Promise<void>((done) => setTimeout(done, 0));

describe('cursor rows', () => {
  it('reads the first page from the start of the list, and answers its nodes and the total', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    expect(page(await load(request()))).toEqual({ rows: list.slice(0, 10), total: 35 });
    expect(server.asked).toEqual([{ first: 10, after: null, where: null, order: null }]);
  });

  it('reads pages asked for in order each from the end of the page before it, one request a page', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    const rows: Person[] = [];
    for (const start of [0, 10, 20, 30]) rows.push(...page(await load(request({ start }))).rows);
    expect(ids(rows)).toEqual(ids(list));
    expect(reads(server)).toEqual([
      [10, null],
      [10, 'after:p9'],
      [10, 'after:p19'],
      [10, 'after:p29'],
    ]);
  });

  it('reads a page again from the cursor kept for its start', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    for (const start of [0, 10, 20]) await load(request({ start }));
    server.asked.length = 0;
    expect(ids(page(await load(request({ start: 10 }))).rows)).toEqual(ids(list.slice(10, 20)));
    expect(ids(page(await load(request({ start: 0 }))).rows)).toEqual(ids(list.slice(0, 10)));
    expect(reads(server)).toEqual([
      [10, 'after:p9'],
      [10, null],
    ]);
  });

  it('reads pages joined in one request from the cursor of the first, and the page after them from where they end', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    for (const start of [0, 10, 20]) await load(request({ start }));
    server.asked.length = 0;
    expect(ids(page(await load(request({ start: 0, count: 20 }))).rows)).toEqual(ids(list.slice(0, 20)));
    expect(ids(page(await load(request({ start: 10, count: 20 }))).rows)).toEqual(ids(list.slice(10, 30)));
    expect(reads(server)).toEqual([
      [20, null],
      [20, 'after:p9'],
    ]);

    const joined = cursorServer(list);
    const fresh = cursorRows<Person>({ run: joined.run });
    await fresh(request({ start: 0, count: 20 }));
    expect(ids(page(await fresh(request({ start: 20 }))).rows)).toEqual(ids(list.slice(20, 30)));
    expect(reads(joined), 'the end of the joined pages is kept').toEqual([
      [20, null],
      [10, 'after:p19'],
    ]);
  });

  it('walks to a start it holds no cursor for from the start of the list, with a request for each page on the way', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    expect(page(await load(request({ start: 30 })))).toEqual({ rows: list.slice(30), total: 35 });
    expect(reads(server)).toEqual([
      [10, null],
      [10, 'after:p9'],
      [10, 'after:p19'],
      [10, 'after:p29'],
    ]);
    server.asked.length = 0;
    await load(request({ start: 20 }));
    expect(reads(server), 'the cursors found on the way are kept').toEqual([[10, 'after:p19']]);
  });

  it('starts a walk from the nearest cursor before the start, and ends it with a step as short as the rows still to pass', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    await load(request());
    server.asked.length = 0;
    expect(ids(page(await load(request({ start: 25 }))).rows)).toEqual(ids(list.slice(25)));
    expect(reads(server)).toEqual([
      [10, 'after:p9'],
      [5, 'after:p19'],
      [10, 'after:p24'],
    ]);
  });

  it('answers no rows, with the total, for a start past the end of the list, as soon as the walk reaches the end', async () => {
    const short = cursorServer(people(12));
    expect(page(await cursorRows<Person>({ run: short.run })(request({ start: 30 })))).toEqual({ rows: [], total: 12 });
    expect(reads(short)).toEqual([
      [10, null],
      [10, 'after:p9'],
    ]);
    const exact = cursorServer(people(20));
    expect(page(await cursorRows<Person>({ run: exact.run })(request({ start: 20 })))).toEqual({ rows: [], total: 20 });
    expect(reads(exact), 'a list that ends with the row before the start').toEqual([
      [10, null],
      [10, 'after:p9'],
    ]);
  });

  it('takes a short page as the end of the list when the server does not say whether more rows follow', async () => {
    const list = people(12);
    let calls = 0;
    const run = async ({ first, after }: NasCursorVariables): Promise<NasCursorPage<Person>> => {
      calls += 1;
      const from = after === null ? 0 : Number(after);
      const nodes = list.slice(from, from + first);
      return { nodes, pageInfo: { endCursor: nodes.length > 0 ? String(from + nodes.length) : null } };
    };
    expect(page(await cursorRows<Person>({ run })(request({ start: 30 })))).toEqual({ rows: [], total: null });
    expect(calls).toBe(2);
  });

  it('sends the filter and the sort with every read, the steps of a walk too', async () => {
    const server = cursorServer(people(35));
    const load = cursorRows<Person, Columns>({ run: server.run });
    await load(request<Columns>({ start: 10, filter: { name: 'person', active: true }, sort: [{ key: 'name', dir: 'desc' }] }));
    const sent = [{ and: [{ name: { contains: 'person' } }, { active: { eq: true } }] }, [{ name: 'DESC' }]];
    expect(server.asked.map(({ where, order }) => [where, order])).toEqual([sent, sent]);

    const searched = cursorServer(people(35));
    const own = cursorRows<Person, string>({
      run: searched.run,
      where: (text) => ({ name: { contains: text } }),
      order: (sort) => [...sort.map(({ key, dir }) => ({ [key]: dir.toUpperCase() })), { id: 'ASC' }],
    });
    await own(request<string>({ filter: 'person 1' }));
    expect(searched.asked).toEqual([{ first: 10, after: null, where: { name: { contains: 'person 1' } }, order: [{ id: 'ASC' }] }]);
  });

  it('gives up every cursor under another sort: the same start is walked to again', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    for (const start of [0, 10]) await load(request({ start }));
    server.asked.length = 0;
    const sort: NasTableSortKey[] = [{ key: 'name', dir: 'desc' }];
    expect(ids(page(await load(request({ start: 10, sort }))).rows)).toEqual(ids([...list].reverse().slice(10, 20)));
    expect(server.asked.map(({ after, order }) => [after, order])).toEqual([
      [null, [{ name: 'DESC' }]],
      ['after:p25', [{ name: 'DESC' }]],
    ]);
    server.asked.length = 0;
    await load(request({ start: 10 }));
    expect(reads(server), 'the cursors of the first sort are not kept either').toEqual([
      [10, null],
      [10, 'after:p9'],
    ]);
  });

  it('gives up every cursor under another filter', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person, Columns>({ run: server.run });
    for (const start of [0, 10]) await load(request<Columns>({ start, filter: {} }));
    server.asked.length = 0;
    const south = list.filter((row) => row.team === 'South');
    expect(ids(page(await load(request<Columns>({ start: 10, filter: { team: 'South' } }))).rows)).toEqual(ids(south.slice(10)));
    expect(server.asked.map(({ after, where }) => [after, where])).toEqual([
      [null, { team: { contains: 'South' } }],
      [`after:${south[9]!.id}`, { team: { contains: 'South' } }],
    ]);
  });

  it("gives up every cursor when the page's own `where` writes another filter for the same request", async () => {
    const server = cursorServer(people(35));
    let team = 'North';
    const load = cursorRows<Person>({ run: server.run, where: () => ({ team: { eq: team } }) });
    await load(request());
    team = 'South';
    server.asked.length = 0;
    await load(request({ start: 10 }));
    expect(server.asked.map(({ after }) => after)).toEqual([null, 'after:p28']);
  });

  it('keeps the cursors when the same filter is written again, its keys in another order', async () => {
    const server = cursorServer(people(35));
    const load = cursorRows<Person, Columns>({ run: server.run, where: () => null });
    await load(request<Columns>({ filter: { team: 'North', name: 'ada' } }));
    server.asked.length = 0;
    await load(request<Columns>({ start: 10, filter: { name: 'ada', team: 'North' } }));
    expect(reads(server)).toEqual([[10, 'after:p9']]);
  });

  it('a request that was aborted is refused with the reason of its signal, and `run` is not called', async () => {
    const run = vi.fn(async () => ({ nodes: [] as Person[] }));
    const controller = new AbortController();
    controller.abort();
    await expect(cursorRows<Person>({ run })(request({ signal: controller.signal }))).rejects.toBe(controller.signal.reason);
    expect(run).not.toHaveBeenCalled();
  });

  it('a walk stops at the step after which its request is aborted', async () => {
    const server = cursorServer(people(60));
    const controller = new AbortController();
    let calls = 0;
    const run = (variables: NasCursorVariables): Promise<NasCursorPage<Person>> => {
      calls += 1;
      if (calls === 2) controller.abort();
      return server.run(variables);
    };
    const refused: unknown = await cursorRows<Person>({ run })(request({ start: 40, signal: controller.signal })).catch(
      (reason: unknown) => reason,
    );
    expect([controller.signal.aborted, refused === controller.signal.reason]).toEqual([true, true]);
    expect(calls, 'no step is sent after it').toBe(2);
  });

  it('hands `run` the signal of the request and the request itself, on every step of a walk', async () => {
    const server = cursorServer(people(35));
    const got: (readonly [AbortSignal, NasTableRequest<unknown, unknown>])[] = [];
    const load = cursorRows<Person>({
      run: (variables, signal, asked) => {
        got.push([signal, asked]);
        return server.run(variables);
      },
    });
    const asked = request({ start: 20, parentKey: 'p1' });
    await load(asked);
    expect(got.length).toBe(3);
    expect(got.every(([signal, each]) => signal === asked.signal && each === asked)).toBe(true);
    expect(server.asked[0], 'the row is no variable').toEqual({ first: 10, after: null, where: null, order: null });
  });

  it('passes on a refusal, with its reason, from the first read and from a step of a walk', async () => {
    expect(await cursorRows<Person>({ run: async () => ({ denied: true, reason: 'Ask an owner.' }) })(request())).toEqual({
      denied: true,
      reason: 'Ask an owner.',
    });
    const server = cursorServer(people(35));
    let calls = 0;
    const run = async (variables: NasCursorVariables): Promise<NasCursorPage<Person> | { readonly denied: true }> => {
      calls += 1;
      return calls === 2 ? { denied: true } : server.run(variables);
    };
    expect(await cursorRows<Person>({ run })(request({ start: 30 }))).toEqual({ denied: true });
    expect(calls).toBe(2);
  });

  it('answers an unknown total for a connection with none, and no rows for one with neither nodes nor edges', async () => {
    const list = people(35);
    const server = cursorServer(list, { counts: false });
    expect(page(await cursorRows<Person>({ run: server.run })(request()))).toEqual({ rows: list.slice(0, 10), total: null });
    expect(page(await cursorRows<Person>({ run: async () => ({}) })(request()))).toEqual({ rows: [], total: null });
    const empty = { nodes: null, edges: null, pageInfo: null, totalCount: null };
    expect(page(await cursorRows<Person>({ run: async () => empty })(request()))).toEqual({ rows: [], total: null });
  });

  it('fails the request when `run` returns nothing, so that a field a server left empty is not shown as an empty list', async () => {
    await expect(cursorRows<Person>({ run: async () => null })(request())).rejects.toThrow('`run` returned nothing');
    await expect(cursorRows<Person>({ run: async () => undefined })(request())).rejects.toThrow('`run` returned nothing');
  });

  it('reads the rows of edges and keeps the cursor of each: a start inside a page that was read needs no walk', async () => {
    const list = people(35);
    const server = cursorServer(list, { shape: 'edges' });
    const load = cursorRows<Person>({ run: server.run });
    expect(page(await load(request()))).toEqual({ rows: list.slice(0, 10), total: 35 });
    server.asked.length = 0;
    expect(ids(page(await load(request({ start: 4, count: 3 }))).rows)).toEqual(['p4', 'p5', 'p6']);
    expect(reads(server)).toEqual([[3, 'after:p3']]);
  });

  it('reads the rows of edges that carry no cursor, and the next page from the end cursor of the page', async () => {
    const list = people(35);
    const server = cursorServer(list, { shape: 'bare edges' });
    const load = cursorRows<Person>({ run: server.run });
    const rows: Person[] = [];
    for (const start of [0, 10]) rows.push(...page(await load(request({ start }))).rows);
    expect(ids(rows)).toEqual(ids(list.slice(0, 20)));
    expect(reads(server)).toEqual([
      [10, null],
      [10, 'after:p9'],
    ]);
  });

  it('fails a request for a later page when the connection carries no cursor at all', async () => {
    const list = people(35);
    const load = cursorRows<Person>({ run: async ({ first }) => ({ nodes: list.slice(0, first), totalCount: list.length }) });
    expect(page(await load(request())).rows.length, 'the first page needs none').toBe(10);
    await expect(load(request({ start: 10 }))).rejects.toThrow('carries no cursor');
  });

  it('a `run` that fails fails the request with its error, and the cursors read before it stay', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const error = new Error('the server is away');
    let failing = false;
    const load = cursorRows<Person>({ run: (variables) => (failing ? Promise.reject(error) : server.run(variables)) });
    await load(request());
    failing = true;
    await expect(load(request({ start: 10 }))).rejects.toBe(error);
    failing = false;
    expect(ids(page(await load(request({ start: 10 }))).rows)).toEqual(ids(list.slice(10, 20)));
    expect(reads(server)).toEqual([
      [10, null],
      [10, 'after:p9'],
    ]);
  });

  it("keeps the cursors of a row's children apart from the list's own", async () => {
    const list = cursorServer(people(35));
    const children = cursorServer(people(25).map((row) => ({ ...row, id: `c${row.id}` })));
    const load = cursorRows<Person>({
      run: (variables, _signal, asked) => (asked.parentKey === undefined ? list : children).run(variables),
    });
    for (const start of [0, 10]) await load(request({ start }));
    await load(request({ parentKey: 'p1' }));
    expect(ids(page(await load(request({ parentKey: 'p1', start: 10 }))).rows)).toEqual(ids(children.list.slice(10, 20)));
    expect(ids(page(await load(request({ start: 20 }))).rows)).toEqual(ids(list.list.slice(20, 30)));
    expect(reads(children)).toEqual([
      [10, null],
      [10, 'after:cp9'],
    ]);
    expect(reads(list)).toEqual([
      [10, null],
      [10, 'after:p9'],
      [10, 'after:p19'],
    ]);
  });

  it('reads pages asked for at once each once, when every page brings the cursor that was kept for the next', async () => {
    for (const cursors of ['row', 'place'] as const) {
      const list = people(35);
      const server = cursorServer(list, { cursors });
      const load = cursorRows<Person>({ run: server.run });
      for (const start of [0, 10, 20]) await load(request({ start }));
      server.asked.length = 0;
      const pages = await Promise.all([0, 10, 20].map((start) => load(request({ start }))));
      expect(ids(pages.flatMap((each) => page(each).rows)), cursors).toEqual(ids(list.slice(0, 30)));
      expect(server.asked.length, cursors).toBe(3);
    }
  });

  it('reads a page once more when the page before it brings another cursor: a row added before them is not passed over', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    for (const start of [0, 10, 20]) await load(request({ start }));
    server.list = [{ ...list[0]!, id: 'new' }, ...list];
    server.asked.length = 0;
    const pages = await Promise.all([0, 10, 20].map((start) => load(request({ start }))));
    expect(ids(pages.flatMap((each) => page(each).rows))).toEqual(ids(server.list.slice(0, 30)));
    expect(reads(server)).toEqual([
      [10, null],
      [10, 'after:p9'],
      [10, 'after:p19'],
      [10, 'after:p8'],
      [10, 'after:p18'],
    ]);
  });

  it('reads a page once more when the page before it brings another cursor: a row taken away before them is not answered twice', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    for (const start of [0, 10, 20]) await load(request({ start }));
    server.list = list.slice(1);
    server.asked.length = 0;
    const pages = await Promise.all([0, 10, 20].map((start) => load(request({ start }))));
    expect(ids(pages.flatMap((each) => page(each).rows))).toEqual(ids(server.list.slice(0, 30)));
    expect(reads(server)).toEqual([
      [10, null],
      [10, 'after:p9'],
      [10, 'after:p19'],
      [10, 'after:p10'],
      [10, 'after:p20'],
    ]);
  });

  it('a page whose cursor a read on its way brings waits for that read: no page is walked to twice', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const load = cursorRows<Person>({ run: server.run });
    const pages = await Promise.all([0, 10, 20].map((start) => load(request({ start }))));
    expect(ids(pages.flatMap((each) => page(each).rows))).toEqual(ids(list.slice(0, 30)));
    expect(reads(server)).toEqual([
      [10, null],
      [10, 'after:p9'],
      [10, 'after:p19'],
    ]);
  });

  it('a read that fails does not hold back the page asked for with it', async () => {
    const list = people(35);
    const server = cursorServer(list);
    const error = new Error('the server is away');
    let failing = false;
    const load = cursorRows<Person>({
      run: (variables) => (failing && variables.after === null ? Promise.reject(error) : server.run(variables)),
    });
    for (const start of [0, 10]) await load(request({ start }));
    failing = true;
    const [first, second] = await Promise.allSettled([load(request()), load(request({ start: 10 }))]);
    expect(first).toEqual({ status: 'rejected', reason: error });
    expect(second.status === 'fulfilled' && ids(page(second.value).rows)).toEqual(ids(list.slice(10, 20)));
  });

  it('feeds a table source in append mode: more rows as they are asked for, none twice and none skipped, to the end', async () => {
    const list = people(47);
    const server = cursorServer(list);
    const source = tableSource<Person, string, Columns>({
      key: (row) => row.id,
      pageSize: 10,
      mode: 'append',
      filter: {},
      load: cursorRows({ run: server.run }),
    });
    /** Asks for the next page until the list says there is none. */
    const toTheEnd = async (): Promise<void> => {
      for (let turn = 0; turn < 20 && source.tail() === 'idle'; turn += 1) await source.loadMore();
    };
    source.attach();
    await settle();
    expect(ids(source.rows())).toEqual(ids(list.slice(0, 10)));
    await toTheEnd();
    expect([source.tail(), source.total(), ids(source.rows())]).toEqual(['end', 47, ids(list)]);
    expect(server.asked.length, 'one request a page').toBe(5);

    server.asked.length = 0;
    await source.refresh();
    expect(ids(source.rows()), 'after a refresh').toEqual(ids(list));
    expect(reads(server), 'every page read again, from the cursor kept for it').toEqual([
      [10, null],
      [10, 'after:p9'],
      [10, 'after:p19'],
      [10, 'after:p29'],
      [10, 'after:p39'],
    ]);

    await source.setSort('name', { dir: 'desc' });
    expect(ids(source.rows()), 'a new sort starts from the first page').toEqual(ids([...list].reverse().slice(0, 10)));
    await toTheEnd();
    expect(ids(source.rows()), 'under a sort').toEqual(ids([...list].reverse()));

    await source.setFilter({ team: 'South' });
    await toTheEnd();
    const kept = [...list].reverse().filter((row) => row.team === 'South');
    expect([source.total(), ids(source.rows())], 'under a filter').toEqual([kept.length, ids(kept)]);
    await source.refresh();
    expect(ids(source.rows()), 'after a refresh under them').toEqual(ids(kept));
  });

  it('a table source refreshed after the list changed shows each row of the server once, its pages joined in one request', async () => {
    const list = people(47);
    const server = cursorServer(list);
    const source = tableSource<Person>({
      key: (row) => row.id,
      pageSize: 10,
      maxCount: 30,
      mode: 'append',
      load: cursorRows({ run: server.run }),
    });
    source.attach();
    await settle();
    for (let turn = 0; turn < 20 && source.tail() === 'idle'; turn += 1) await source.loadMore();
    expect(ids(source.rows())).toEqual(ids(list));

    server.asked.length = 0;
    await source.refresh();
    expect(reads(server), 'pages joined up to the most rows of one request').toEqual([
      [30, null],
      [20, 'after:p29'],
    ]);
    expect(ids(source.rows())).toEqual(ids(list));

    server.list = [{ ...list[0]!, id: 'new' }, ...list.filter((row) => row.id !== 'p35')];
    await source.refresh();
    expect([source.total(), ids(source.rows())], 'a row added and a row taken away').toEqual([47, ids(server.list)]);
  });

  it('a table source goes on from a refresh of a list that changed: its next page starts after the last row the refresh read', async () => {
    const list = people(47);
    const server = cursorServer(list);
    const source = tableSource<Person>({ key: (row) => row.id, pageSize: 10, mode: 'append', load: cursorRows({ run: server.run }) });
    source.attach();
    await settle();
    await source.loadMore();
    await source.loadMore();
    expect(ids(source.rows())).toEqual(ids(list.slice(0, 30)));

    server.list = [{ ...list[0]!, id: 'new' }, ...list];
    await source.refresh();
    expect(ids(source.rows()), 'the pages on screen, each read at its own request').toEqual(ids(server.list.slice(0, 30)));
    await source.loadMore();
    expect(ids(source.rows()), 'and the page after them').toEqual(ids(server.list.slice(0, 40)));
  });

  it('feeds a table source in pages mode too: a jump to a later page walks to it from the nearest page read', async () => {
    const list = people(47);
    const server = cursorServer(list);
    const source = tableSource<Person>({ key: (row) => row.id, pageSize: 10, load: cursorRows({ run: server.run }) });
    source.attach();
    await settle();
    server.asked.length = 0;
    await source.setPage(4);
    expect([source.page(), ids(source.rows())]).toEqual([4, ids(list.slice(30, 40))]);
    expect(reads(server)).toEqual([
      [10, 'after:p9'],
      [10, 'after:p19'],
      [10, 'after:p29'],
    ]);
    server.asked.length = 0;
    await source.setPage(3);
    expect([ids(source.rows()), reads(server)], 'a page on the way has its cursor kept').toEqual([
      ids(list.slice(20, 30)),
      [[10, 'after:p19']],
    ]);
  });
});

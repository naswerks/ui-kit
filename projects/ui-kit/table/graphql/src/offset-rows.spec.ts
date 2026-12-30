import { tableSource, type NasTableAnswer, type NasTableRequest, type NasTableSortKey } from '@naswerks/ui-kit/table/source';
import { offsetRows, type NasOffsetPage, type NasOffsetRowsOptions, type NasOffsetVariables } from './offset-rows';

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

/** A server that pages by offset over a list: `run` answers a page of it, and `asked` holds every set of variables it was sent. */
function offsetServer(list: readonly Person[]) {
  const asked: NasOffsetVariables[] = [];
  const run = async (variables: NasOffsetVariables): Promise<NasOffsetPage<Person>> => {
    asked.push(variables);
    const rows = inOrder(
      list.filter((row) => passes(row, variables.where)),
      variables.order,
    );
    return { items: rows.slice(variables.skip, variables.skip + variables.take), totalCount: rows.length };
  };
  return { asked, run };
}

/** A request as the source sends one: the first ten rows, no sort, no filter, not aborted, unless the test says otherwise. */
function request<F = undefined>(over: Partial<NasTableRequest<F, string>> = {}): NasTableRequest<F, string> {
  return { start: 0, count: 10, sort: [], signal: new AbortController().signal, ...over } as NasTableRequest<F, string>;
}

/** An answer's rows and total; an answer that refuses is none a test here reads. */
function page<Row>(answer: NasTableAnswer<Row>): { readonly rows: readonly Row[]; readonly total: number | null } {
  if ('denied' in answer) throw new Error('the loader refused');
  return answer;
}

/** The variables one request is sent with, the page's own `where` and `order` among the options when a test passes them. */
async function sent<F = unknown>(
  over: Partial<NasTableRequest<F, string>>,
  options: Partial<NasOffsetRowsOptions<Person, F>> = {},
): Promise<NasOffsetVariables> {
  const asked: NasOffsetVariables[] = [];
  const run = async (variables: NasOffsetVariables): Promise<NasOffsetPage<Person>> => {
    asked.push(variables);
    return { items: [], totalCount: 0 };
  };
  await offsetRows<Person, F>({ run, ...options })(request<F>(over));
  return asked[0]!;
}

/** Lets every answered promise settle. */
const settle = () => new Promise<void>((done) => setTimeout(done, 0));

describe('offset rows', () => {
  it('sends the start as `skip` and the count as `take`, and answers the items and the total', async () => {
    const list = people(25);
    const server = offsetServer(list);
    const load = offsetRows<Person>({ run: server.run });
    expect(page(await load(request({ start: 10, count: 10 })))).toEqual({ rows: list.slice(10, 20), total: 25 });
    expect(page(await load(request({ start: 20, count: 10 }))), 'a last page comes short').toEqual({ rows: list.slice(20), total: 25 });
    expect(server.asked).toEqual([
      { skip: 10, take: 10, where: null, order: null },
      { skip: 20, take: 10, where: null, order: null },
    ]);
  });

  it('a start before the list is sent as its first row', async () => {
    expect((await sent({ start: -3 })).skip).toBe(0);
  });

  it('sends a sort as one object a key, in the order of the sort, and no sort as `null`', async () => {
    const order = async (...sort: NasTableSortKey[]) => (await sent({ sort })).order;
    expect(await order()).toBeNull();
    expect(await order({ key: 'name', dir: 'asc' })).toEqual([{ name: 'ASC' }]);
    expect(await order({ key: 'name', dir: 'desc' })).toEqual([{ name: 'DESC' }]);
    expect(await order({ key: 'team', dir: 'desc' }, { key: 'name', dir: 'asc' })).toEqual([{ team: 'DESC' }, { name: 'ASC' }]);
  });

  it("sends a column's text as `contains` without the spaces around it, a list as `in`, a number and a boolean as `eq`", async () => {
    const where = async (filter: Columns) => (await sent<Columns>({ filter })).where;
    expect(await where({ name: ' ada ' })).toEqual({ name: { contains: 'ada' } });
    expect(await where({ team: ['North', 'East'] })).toEqual({ team: { in: ['North', 'East'] } });
    expect(await where({ age: 42 })).toEqual({ age: { eq: 42 } });
    expect(await where({ age: 0 }), 'zero is a value').toEqual({ age: { eq: 0 } });
    expect(await where({ active: true })).toEqual({ active: { eq: true } });
    expect(await where({ active: false }), 'false is a value').toEqual({ active: { eq: false } });
  });

  it('sends a range as `gte` and `lte`, an end that is left out as neither, and a range with no end as no filter', async () => {
    const where = async (filter: Columns) => (await sent<Columns>({ filter })).where;
    expect(await where({ age: { from: 18, to: 65 } })).toEqual({ age: { gte: 18, lte: 65 } });
    expect(await where({ age: { from: 0 } }), 'zero is an end').toEqual({ age: { gte: 0 } });
    expect(await where({ joined: { to: '2026-03-31' } }), 'a text that sorts as its date does').toEqual({ joined: { lte: '2026-03-31' } });
    expect(await where({ age: { from: null, to: 65 } })).toEqual({ age: { lte: 65 } });
    expect(await where({ age: { from: null, to: '  ' } }), 'no end set: the column is left out').toBeNull();
    expect(await where({ name: 'ada', age: { from: 18 } })).toEqual({ and: [{ name: { contains: 'ada' } }, { age: { gte: 18 } }] });
  });

  it('joins the filters of several columns with `and`, in the order of the filter', async () => {
    expect((await sent<Columns>({ filter: { name: 'ada', team: ['North'], active: true } })).where).toEqual({
      and: [{ name: { contains: 'ada' } }, { team: { in: ['North'] } }, { active: { eq: true } }],
    });
  });

  it('leaves out a column whose value is unset, and sends `null` when no column is set', async () => {
    const where = async (filter: Columns | null | undefined) => (await sent<Columns | null | undefined>({ filter })).where;
    expect(await where({ name: 'ada', team: [], age: null, active: undefined, id: '  ' })).toEqual({ name: { contains: 'ada' } });
    expect(await where({ name: '', team: [], age: null, active: undefined })).toBeNull();
    expect(await where({})).toBeNull();
    expect(await where(null)).toBeNull();
    expect(await where(undefined)).toBeNull();
  });

  it('sends `null` for a filter that is not one value per column: a text, a number, a list, a date, a map', async () => {
    for (const filter of ['ada', 7, ['North'], new Date(0), new Map([['name', 'ada']])]) {
      expect((await sent<unknown>({ filter })).where, String(filter)).toBeNull();
    }
  });

  it("fails the request, and sends nothing, for a column's value of another kind: a date, an object, a number that is none", async () => {
    for (const value of [new Date(0), { least: 1, most: 2 }, { from: 1, step: 2 }, Number.NaN, Number.POSITIVE_INFINITY]) {
      const run = vi.fn(async () => ({ items: [] as Person[] }));
      const load = offsetRows<Person, Columns>({ run });
      const failed = load(request<Columns>({ filter: { name: 'ada', joined: value } }));
      await expect(failed, String(value)).rejects.toThrow(TypeError);
      await expect(failed, String(value)).rejects.toThrow('The filter of "joined"');
      expect(run).not.toHaveBeenCalled();
    }
  });

  it("writes `where` and `order` with the page's own functions, which get the filter and the sort as the request has them", async () => {
    const where = vi.fn((text: string | undefined) => (text ? { or: [{ name: { contains: text } }, { team: { contains: text } }] } : null));
    const order = vi.fn((sort: readonly NasTableSortKey[]) => [
      ...sort.map(({ key, dir }) => ({ [key]: dir.toUpperCase() })),
      { id: 'ASC' },
    ]);
    const searched = await sent<string | undefined>({ filter: 'ada', sort: [{ key: 'name', dir: 'desc' }] }, { where, order });
    expect([searched.where, searched.order]).toEqual([
      { or: [{ name: { contains: 'ada' } }, { team: { contains: 'ada' } }] },
      [{ name: 'DESC' }, { id: 'ASC' }],
    ]);
    const plain = await sent<string | undefined>({}, { where, order });
    expect([plain.where, plain.order], 'with no filter and no sort they are asked too').toEqual([null, [{ id: 'ASC' }]]);
    expect(where.mock.calls.map(([filter]) => filter)).toEqual(['ada', undefined]);
    expect(order.mock.calls.map(([sort]) => sort)).toEqual([[{ key: 'name', dir: 'desc' }], []]);
  });

  it('hands `run` the signal of the request and the request itself, the row whose children are asked for with it', async () => {
    const run = vi.fn(async (_variables: NasOffsetVariables, _signal: AbortSignal, _request: NasTableRequest<unknown, unknown>) => ({
      items: [] as Person[],
    }));
    const asked = request({ parentKey: 'p1', start: 20 });
    await offsetRows<Person>({ run })(asked);
    expect(run).toHaveBeenCalledTimes(1);
    const [variables, signal, got] = run.mock.calls[0]!;
    expect(variables, 'the row is no variable').toEqual({ skip: 20, take: 10, where: null, order: null });
    expect(signal).toBe(asked.signal);
    expect(got).toBe(asked);
    expect(got.parentKey).toBe('p1');
  });

  it('answers no rows for items that are missing or `null`, and an unknown total for a total that is', async () => {
    expect(page(await offsetRows<Person>({ run: async () => ({}) })(request()))).toEqual({ rows: [], total: null });
    expect(page(await offsetRows<Person>({ run: async () => ({ items: null, totalCount: null }) })(request()))).toEqual({
      rows: [],
      total: null,
    });
    const rows = people(3);
    expect(page(await offsetRows<Person>({ run: async () => ({ items: rows }) })(request()))).toEqual({ rows, total: null });
  });

  it('fails the request when `run` returns nothing, so that a field a server left empty is not shown as an empty list', async () => {
    await expect(offsetRows<Person>({ run: async () => null })(request())).rejects.toThrow('`run` returned nothing');
    await expect(offsetRows<Person>({ run: async () => undefined })(request())).rejects.toThrow('`run` returned nothing');
  });

  it('passes on a refusal, with its reason', async () => {
    expect(await offsetRows<Person>({ run: async () => ({ denied: true }) })(request())).toEqual({ denied: true });
    expect(await offsetRows<Person>({ run: async () => ({ denied: true, reason: 'Ask an owner.' }) })(request())).toEqual({
      denied: true,
      reason: 'Ask an owner.',
    });
  });

  it('a request that was aborted is refused with the reason of its signal, and `run` is not called', async () => {
    const run = vi.fn(async () => ({ items: [] as Person[] }));
    const controller = new AbortController();
    controller.abort();
    await expect(offsetRows<Person>({ run })(request({ signal: controller.signal }))).rejects.toBe(controller.signal.reason);
    expect(run).not.toHaveBeenCalled();
  });

  it('a `run` that fails fails the request with its error', async () => {
    const error = new Error('the server is away');
    await expect(offsetRows<Person>({ run: () => Promise.reject(error) })(request())).rejects.toBe(error);
  });

  it('feeds a table source page by page: every row of the server once, in its order, under a sort and under a filter', async () => {
    const list = people(47);
    const server = offsetServer(list);
    const source = tableSource<Person, string, Columns>({
      key: (row) => row.id,
      pageSize: 10,
      filter: {},
      load: offsetRows({ run: server.run }),
    });
    /** Every page there is, turned to in order. */
    const read = async (): Promise<string[]> => {
      const all: Person[] = [];
      for (let at = 1; at <= (source.pages() ?? 0); at += 1) {
        await source.setPage(at);
        all.push(...source.rows());
      }
      return ids(all);
    };
    source.attach();
    await settle();
    expect([source.state(), source.total(), source.pages()]).toEqual(['ready', 47, 5]);
    expect(await read()).toEqual(ids(list));

    await source.setSort('name', { dir: 'desc' });
    expect([source.page(), ids(source.rows())], 'a new sort starts at the first page').toEqual([1, ids([...list].reverse().slice(0, 10))]);
    expect(await read()).toEqual(ids([...list].reverse()));

    await source.setFilter({ team: 'North', active: true });
    const kept = [...list].reverse().filter((row) => row.team === 'North' && row.active);
    expect([source.total(), source.pages()]).toEqual([kept.length, 1]);
    expect(await read()).toEqual(ids(kept));
    expect(server.asked.at(-1)).toEqual({
      skip: 0,
      take: 10,
      where: { and: [{ team: { contains: 'North' } }, { active: { eq: true } }] },
      order: [{ name: 'DESC' }],
    });

    await source.setFilter({});
    await source.setPage(3);
    const shown = ids(source.rows());
    await source.refresh();
    expect([source.page(), ids(source.rows())], 'a refresh reads the page on screen').toEqual([3, shown]);
    expect(server.asked.at(-1)).toMatchObject({ skip: 20, take: 10 });
  });

  it('feeds a table source in append mode: more rows as they are asked for, none twice and none skipped, to the end', async () => {
    const list = people(47);
    const server = offsetServer(list);
    const source = tableSource<Person, string, Columns>({
      key: (row) => row.id,
      pageSize: 10,
      mode: 'append',
      load: offsetRows({ run: server.run }),
    });
    /** Asks for the next page until the list says there is none. */
    const toTheEnd = async (): Promise<void> => {
      for (let turn = 0; turn < 20 && source.tail() === 'idle'; turn += 1) await source.loadMore();
    };
    source.attach();
    await settle();
    expect(ids(source.rows())).toEqual(ids(list.slice(0, 10)));
    await toTheEnd();
    expect([source.tail(), ids(source.rows())]).toEqual(['end', ids(list)]);
    expect(server.asked.map(({ skip }) => skip)).toEqual([0, 10, 20, 30, 40]);

    await source.refresh();
    expect(ids(source.rows()), 'after a refresh').toEqual(ids(list));

    await source.setSort('age');
    await toTheEnd();
    expect(ids(source.rows()), 'under a sort').toEqual(ids([...list].sort((a, b) => a.age - b.age)));

    await source.setFilter({ team: ['South', 'East'] });
    await toTheEnd();
    const kept = [...list].sort((a, b) => a.age - b.age).filter((row) => row.team !== 'North');
    expect([source.total(), ids(source.rows())], 'under a filter').toEqual([kept.length, ids(kept)]);
  });
});

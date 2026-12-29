import { signal } from '@angular/core';
import { localRows } from './local-rows';
import { tableSource, type NasTableAnswer, type NasTableRequest, type NasTableSortKey } from './table-source';

interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
  readonly age?: number | null;
  readonly joined?: Date | null;
}

const PEOPLE: readonly Person[] = [
  { id: 'p1', name: 'Eve', team: 'North', age: 9, joined: new Date(2023, 4, 2) },
  { id: 'p2', name: 'adam', team: 'South', age: 100, joined: new Date(2021, 0, 15) },
  { id: 'p3', name: 'Otto', team: 'North', age: 10, joined: new Date(2022, 10, 30) },
  { id: 'p4', name: 'Élan', team: 'South', age: null, joined: null },
  { id: 'p5', name: 'Bea', team: 'East' },
];

/** A request as the source sends one: the first ten rows, no sort, no filter, not aborted, unless the test says otherwise. */
function request<F = undefined>(over: Partial<NasTableRequest<F, string>> = {}): NasTableRequest<F, string> {
  return { start: 0, count: 10, sort: [], signal: new AbortController().signal, ...over } as NasTableRequest<F, string>;
}

/** An answer's rows and total; an answer that refuses is none of this loader's. */
function page<Row>(answer: NasTableAnswer<Row>): { readonly rows: readonly Row[]; readonly total: number | null } {
  if ('denied' in answer) throw new Error('the loader refused');
  return answer;
}

const names = (answer: NasTableAnswer<Person>) => page(answer).rows.map((row) => row.name);
const by = (...keys: NasTableSortKey[]) => keys;

/** Lets every answered promise settle. */
const settle = () => new Promise<void>((done) => setTimeout(done, 0));

describe('local rows', () => {
  it('with no sort and no filter, answers the page asked for in the order of the array, and the total', async () => {
    const load = localRows(PEOPLE);
    expect(page(await load(request({ start: 1, count: 2 })))).toEqual({ rows: [PEOPLE[1], PEOPLE[2]], total: 5 });
    expect(page(await load(request({ start: 4, count: 2 }))), 'a last page comes short').toEqual({ rows: [PEOPLE[4]], total: 5 });
    expect(page(await load(request({ start: 10, count: 2 }))), 'past the end').toEqual({ rows: [], total: 5 });
  });

  it('sorts text in the order of the language, whatever its case and accents, each way', async () => {
    const load = localRows(PEOPLE);
    expect(names(await load(request({ sort: by({ key: 'name', dir: 'asc' }) })))).toEqual(['adam', 'Bea', 'Élan', 'Eve', 'Otto']);
    expect(names(await load(request({ sort: by({ key: 'name', dir: 'desc' }) })))).toEqual(['Otto', 'Eve', 'Élan', 'Bea', 'adam']);
  });

  it('sorts numbers and dates by value, each way', async () => {
    const load = localRows(PEOPLE.slice(0, 3));
    expect(names(await load(request({ sort: by({ key: 'age', dir: 'asc' }) })))).toEqual(['Eve', 'Otto', 'adam']);
    expect(names(await load(request({ sort: by({ key: 'age', dir: 'desc' }) })))).toEqual(['adam', 'Otto', 'Eve']);
    expect(names(await load(request({ sort: by({ key: 'joined', dir: 'asc' }) })))).toEqual(['adam', 'Otto', 'Eve']);
    expect(names(await load(request({ sort: by({ key: 'joined', dir: 'desc' }) })))).toEqual(['Eve', 'Otto', 'adam']);
  });

  it('sorts by two columns: the first decides, the second breaks its ties', async () => {
    const load = localRows(PEOPLE);
    const sort = by({ key: 'team', dir: 'asc' }, { key: 'name', dir: 'desc' });
    expect(page(await load(request({ sort }))).rows.map((row) => [row.team, row.name])).toEqual([
      ['East', 'Bea'],
      ['North', 'Otto'],
      ['North', 'Eve'],
      ['South', 'Élan'],
      ['South', 'adam'],
    ]);
  });

  it('rows with no value in the sorted column come last, each way, in the order they had', async () => {
    const load = localRows(PEOPLE);
    expect(names(await load(request({ sort: by({ key: 'age', dir: 'asc' }) })))).toEqual(['Eve', 'Otto', 'adam', 'Élan', 'Bea']);
    expect(names(await load(request({ sort: by({ key: 'age', dir: 'desc' }) })))).toEqual(['adam', 'Otto', 'Eve', 'Élan', 'Bea']);
    expect(names(await load(request({ sort: by({ key: 'joined', dir: 'desc' }) }))).slice(3)).toEqual(['Élan', 'Bea']);
  });

  it('a sort key no row has leaves the order of the array, and the array itself is never reordered', async () => {
    const rows = [...PEOPLE];
    const load = localRows(rows);
    expect(names(await load(request({ sort: by({ key: 'missing', dir: 'desc' }) })))).toEqual(PEOPLE.map((row) => row.name));
    await load(request({ sort: by({ key: 'name', dir: 'asc' }) }));
    expect(rows).toEqual(PEOPLE);
  });

  it('keeps the rows the filter function keeps, and the total counts them alone', async () => {
    const asked: string[] = [];
    const load = localRows<Person, string>(PEOPLE, {
      filter: (row, text) => {
        asked.push(text);
        return row.team === text;
      },
    });
    const answer = page(await load(request<string>({ filter: 'North', count: 1, sort: by({ key: 'name', dir: 'asc' }) })));
    expect([answer.rows.map((row) => row.name), answer.total]).toEqual([['Eve'], 2]);
    expect(new Set(asked), 'each row asked with the filter of the request').toEqual(new Set(['North']));
  });

  it('a request with no filter keeps every row and never calls the filter function', async () => {
    const filter = vi.fn(() => false);
    const load = localRows<Person, string | null>(PEOPLE, { filter });
    expect(page(await load(request<string | null>())).total).toBe(5);
    expect(page(await load(request<string | null>({ filter: null }))).total).toBe(5);
    expect(filter).not.toHaveBeenCalled();
    expect(page(await load(request<string | null>({ filter: '' }))).total, 'an empty text is a filter').toBe(0);
  });

  it('reads the rows again on each request: an array a function returns, or a signal', async () => {
    let held: readonly Person[] = PEOPLE.slice(0, 2);
    const fromFunction = localRows(() => held);
    expect(page(await fromFunction(request())).total).toBe(2);
    held = PEOPLE;
    expect(page(await fromFunction(request())).total).toBe(5);

    const rows = signal<readonly Person[]>(PEOPLE.slice(0, 1));
    const fromSignal = localRows(rows);
    expect(names(await fromSignal(request()))).toEqual(['Eve']);
    rows.set(PEOPLE.slice(1, 3));
    expect(names(await fromSignal(request()))).toEqual(['adam', 'Otto']);
  });

  it('a request that was aborted is refused with the reason of its signal', async () => {
    const load = localRows(PEOPLE);
    const controller = new AbortController();
    controller.abort();
    await expect(load(request({ signal: controller.signal }))).rejects.toBe(controller.signal.reason);
  });

  it("a request for a row's children answers none: the rows are one list", async () => {
    const load = localRows(PEOPLE);
    expect(page(await load(request({ parentKey: 'p1' })))).toEqual({ rows: [], total: 0 });
  });

  it('feeds a table source: its first page, a sort, a filter and a page, each landed when its call settles', async () => {
    const source = tableSource<Person, string, string>({
      key: (row) => row.id,
      pageSize: 2,
      sort: [{ key: 'name', dir: 'asc' }],
      load: localRows(PEOPLE, { filter: (row, team: string) => row.team === team }),
    });
    source.attach();
    await settle();
    expect([source.state(), source.rows().map((row) => row.name), source.total(), source.pages()]).toEqual([
      'ready',
      ['adam', 'Bea'],
      5,
      3,
    ]);
    await source.setPage(3);
    expect([source.page(), source.rows().map((row) => row.name)]).toEqual([3, ['Otto']]);
    await source.setSort('age', { dir: 'desc' });
    expect([source.page(), source.rows().map((row) => row.name)], 'a new sort starts at the first page').toEqual([1, ['adam', 'Otto']]);
    await source.setFilter('South');
    expect([source.rows().map((row) => row.name), source.total(), source.pages()]).toEqual([['adam', 'Élan'], 2, 1]);
  });

  it('rows that change show after a refresh of the source', async () => {
    const rows = signal<readonly Person[]>(PEOPLE.slice(0, 2));
    const source = tableSource<Person>({ key: (row) => row.id, load: localRows(rows) });
    source.attach();
    await settle();
    expect(source.rows().map((row) => row.name)).toEqual(['Eve', 'adam']);
    rows.update((held) => [...held, PEOPLE[4]!]);
    expect(source.rows().length, 'nothing is read until the source is asked').toBe(2);
    await source.refresh();
    expect([source.rows().map((row) => row.name), source.total()]).toEqual([['Eve', 'adam', 'Bea'], 3]);
  });

  it('a list emptied by its filter is the empty state of the source', async () => {
    const source = tableSource<Person, string, string>({
      key: (row) => row.id,
      load: localRows(PEOPLE, { filter: (row, team: string) => row.team === team }),
    });
    source.attach();
    await settle();
    await source.setFilter('West');
    expect([source.state(), source.total()]).toEqual(['empty', 0]);
  });
});

/** A row of any kind of value, for the order two thousand of them are put in. */
interface Mixed {
  readonly id: number;
  readonly a: unknown;
  readonly b: unknown;
}

/** The order a comparison of the rows themselves gives: the measure the loader's sort is held to. */
function comparedByRows(rows: readonly Mixed[], sort: readonly NasTableSortKey[]): readonly Mixed[] {
  const collator = new Intl.Collator();
  const plain = (value: unknown): number | bigint | string | null => {
    const now = value instanceof Date ? value.getTime() : typeof value === 'boolean' ? Number(value) : value;
    if (now === null || now === undefined || (typeof now === 'number' && Number.isNaN(now))) return null;
    return typeof now === 'number' || typeof now === 'bigint' || typeof now === 'string' ? now : String(now);
  };
  return [...rows].sort((left, right) => {
    for (const { key, dir } of sort) {
      const x = plain((left as unknown as Record<string, unknown>)[key]);
      const y = plain((right as unknown as Record<string, unknown>)[key]);
      if (x === null || y === null) {
        if (x !== y) return x === null ? 1 : -1;
        continue;
      }
      const order = typeof x === 'string' || typeof y === 'string' ? collator.compare(String(x), String(y)) : x < y ? -1 : x > y ? 1 : 0;
      if (order !== 0) return dir === 'asc' ? order : -order;
    }
    return 0;
  });
}

/** Numbers that look random and are the same on every run, each from 0 up to 1. Every step stays within 32 bits. */
function numbersFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

describe('localRows, sorting many rows', () => {
  it('puts two thousand rows of every kind of value in the order a comparison of the rows gives, ties in the order they came', async () => {
    const next = numbersFrom(5);
    const any = (): unknown => {
      const kind = Math.floor(next() * 8);
      const n = Math.floor(next() * 40);
      return [n, n / 7, `w${n}`, `W${n}`, new Date(2020, 0, 1 + n), n % 2 === 0, null, Number.NaN][kind];
    };
    const rows: Mixed[] = Array.from({ length: 2000 }, (_, id) => ({ id, a: any(), b: any() }));
    const sorts: NasTableSortKey[][] = [
      [{ key: 'a', dir: 'asc' }],
      [{ key: 'a', dir: 'desc' }],
      [
        { key: 'b', dir: 'desc' },
        { key: 'a', dir: 'asc' },
      ],
      [
        { key: 'a', dir: 'asc' },
        { key: 'b', dir: 'asc' },
        { key: 'missing', dir: 'desc' },
      ],
    ];
    const load = localRows(rows);
    for (const sort of sorts) {
      const got = page(await load(request({ sort, count: rows.length }))).rows.map((row) => row.id);
      expect(got, JSON.stringify(sort)).toEqual(comparedByRows(rows, sort).map((row) => row.id));
    }
    expect(page(await load(request({ count: rows.length }))).rows, 'with no sort, the rows as they are').toEqual(rows);
  });

  it('puts columns of texts alone and of numbers alone in that same order, whatever characters the texts hold', async () => {
    const next = numbersFrom(9);
    const pick = <T>(from: readonly T[]): T => from[Math.floor(next() * from.length) % from.length]!;
    // Plain letters, digits and signs, in both cases, with texts that start alike and texts that are the same.
    const plain = [
      '',
      'a',
      'A',
      'ab',
      'aB',
      'Ab',
      'AB',
      'abc',
      'ab c',
      'ab-c',
      'b',
      'B',
      'ba',
      '10',
      '9',
      '09',
      'a1',
      'a10',
      'a9',
      'Zed',
      'zed',
      'zeD',
      ' a',
      'a ',
    ];
    // Letters with accents, and letters the language orders as two (a sharp s, a ligature).
    const accented = [
      ...plain,
      'é',
      'e',
      'É',
      'ea',
      'éa',
      'eb',
      'straße',
      'strasse',
      'strast',
      'Zoë',
      'zoe',
      'zoo',
      'æ',
      'ae',
      'af',
      'ñ',
      'n',
      'nz',
      'ña',
      'ö',
      'oe',
      'of',
    ];
    // An accent as a character of its own, and characters made of a pair.
    const any = [...accented, 'e\u0301', 'e\u0301a', '\u{1F600}', '\u{1F600}a', 'a\u{1F601}', '\u00ad', 'a\u00adb'];
    const numbers = [0, -0, 1, 1.5, -3, 7, 7, 1e21, 5e-324, Infinity, -Infinity, Number.NaN, null];
    const name = (): string => `${pick(['Ada', 'Ben', 'ada', 'Cleo'])} ${pick(['Park', 'Ortiz', 'park'])} ${Math.floor(next() * 50)}`;
    const text = (from: readonly string[]): unknown => (next() < 0.1 ? null : next() < 0.5 ? name() : pick(from));
    const rows = Array.from({ length: 3000 }, (_, id) => ({ id, a: text(plain), b: pick(numbers), c: text(accented), d: text(any) }));
    const each = ['a', 'b', 'c', 'd'].flatMap((key) => [[{ key, dir: 'asc' }], [{ key, dir: 'desc' }]] as NasTableSortKey[][]);
    const sorts: NasTableSortKey[][] = [
      ...each,
      [
        { key: 'a', dir: 'desc' },
        { key: 'b', dir: 'asc' },
      ],
      [
        { key: 'b', dir: 'desc' },
        { key: 'd', dir: 'asc' },
        { key: 'c', dir: 'desc' },
      ],
    ];
    const load = localRows(rows);
    for (const sort of sorts) {
      const got = page(await load(request({ sort, count: rows.length }))).rows.map((row) => row.id);
      expect(got, JSON.stringify(sort)).toEqual(comparedByRows(rows as unknown as Mixed[], sort).map((row) => row.id));
    }
  });

  it('sorts a column of one text, of no value at all, and of no rows', async () => {
    const same = Array.from({ length: 50 }, (_, id) => ({ id, a: 'Open', b: null }));
    for (const key of ['a', 'b']) {
      const got = page(await localRows(same)(request({ sort: [{ key, dir: 'desc' }], count: 50 }))).rows;
      expect(got, key).toEqual(same);
    }
    expect(page(await localRows([])(request({ sort: [{ key: 'a', dir: 'asc' }] })))).toEqual({ rows: [], total: 0 });
  });
});

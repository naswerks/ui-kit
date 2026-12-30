import { placesOf } from './places';

interface Row {
  readonly id: unknown;
}

/** What a map of the keys answers: the oracle every list is held against. */
const oracle = (rows: readonly Row[]) => new Map(rows.map((row, at) => [row.id, at]));

/** The same numbers on every run. */
function numbersFrom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Keys no list here holds, and keys that only look like one a list holds. */
const STRANGERS: readonly unknown[] = [-1, -5000, 0.5, 1.5, 2000.25, NaN, Infinity, -Infinity, '0', '1', '1500', null, undefined, {}];

/** Every key of the list, the keys beside its least and its most, and the strangers: each answered as the map answers it. */
function expectAsAMap(rows: readonly Row[], label: string): void {
  const places = placesOf(rows, (row) => row.id);
  const map = oracle(rows);
  const numbers = rows.map((row) => row.id).filter((key): key is number => typeof key === 'number' && Number.isFinite(key));
  const least = numbers.reduce((a, b) => Math.min(a, b), 0);
  const most = numbers.reduce((a, b) => Math.max(a, b), 0);
  const asked = [...map.keys(), ...STRANGERS, least - 1, least - 2, most + 1, most + 2, most * 4, -0];
  const wrong = asked.filter((key) => places.get(key) !== map.get(key) || places.has(key) !== map.has(key));
  expect(wrong.slice(0, 5), label).toEqual([]);
}

describe('the places of a list by key', () => {
  it('a long list keyed by whole numbers close together answers as a map of its keys does, and is held in no map', () => {
    const next = numbersFrom(7);
    const lists: Record<string, Row[]> = {
      'ids from one': Array.from({ length: 5000 }, (_, at) => ({ id: at + 1 })),
      'ids from zero': Array.from({ length: 1024 }, (_, at) => ({ id: at })),
      'ids that start high': Array.from({ length: 3000 }, (_, at) => ({ id: 9_000_000 + at })),
      'ids under zero': Array.from({ length: 2000 }, (_, at) => ({ id: at - 1500 })),
      'ids with gaps, out of order': Array.from({ length: 4000 }, (_, at) => ({ id: at * 3 + 10 })).sort(() => next() - 0.5),
      'an id twice: the later row has it': [...Array.from({ length: 2000 }, (_, at) => ({ id: at })), { id: 5 }, { id: 0 }, { id: 1999 }],
    };
    for (const [label, rows] of Object.entries(lists)) {
      expect(placesOf(rows, (row) => row.id) instanceof Map, `${label}: held in a typed array`).toBe(false);
      expectAsAMap(rows, label);
    }
  });

  it('any other list is held in a map: a short one, keys that are not whole numbers, and keys that lie far apart', () => {
    const lists: Record<string, Row[]> = {
      'a short list': Array.from({ length: 1023 }, (_, at) => ({ id: at })),
      'no rows': [],
      texts: Array.from({ length: 2000 }, (_, at) => ({ id: `row-${at}` })),
      'texts of digits': Array.from({ length: 2000 }, (_, at) => ({ id: String(at) })),
      'one text among numbers': [...Array.from({ length: 2000 }, (_, at) => ({ id: at })), { id: 'last' }],
      'a fraction among them': [...Array.from({ length: 2000 }, (_, at) => ({ id: at })), { id: 0.5 }],
      'a key that is no number': [...Array.from({ length: 2000 }, (_, at) => ({ id: at })), { id: NaN }],
      'keys far apart': Array.from({ length: 2000 }, (_, at) => ({ id: at * 1000 })),
      'a key past what a number holds exactly': [...Array.from({ length: 2000 }, (_, at) => ({ id: at })), { id: 2 ** 60 }],
    };
    for (const [label, rows] of Object.entries(lists)) {
      expect(placesOf(rows, (row) => row.id) instanceof Map, `${label}: held in a map`).toBe(true);
      expectAsAMap(rows, label);
    }
  });

  it('holds over lists of every shape: 60 of them, their keys shuffled, shifted, spread and doubled', () => {
    const next = numbersFrom(23);
    for (let run = 0; run < 60; run += 1) {
      const length = 900 + Math.floor(next() * 3000);
      const shift = Math.floor((next() - 0.5) * 20000);
      const spread = 1 + Math.floor(next() * 6);
      const rows: Row[] = Array.from({ length }, (_, at) => ({ id: shift + at * spread }));
      for (let swap = rows.length - 1; swap > 0; swap -= 1) {
        const other = Math.floor(next() * (swap + 1));
        [rows[swap], rows[other]] = [rows[other]!, rows[swap]!];
      }
      for (let twice = 0; twice < 5; twice += 1) rows.push({ id: rows[Math.floor(next() * length)]!.id });
      expectAsAMap(rows, `run ${run}: ${length} rows from ${shift}, every ${spread}`);
    }
  });
});

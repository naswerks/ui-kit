import { CASE } from './case';

/** One row of the list both grids draw. A wide table adds numbered columns, `x0`, `x1` and on. */
export interface Row {
  readonly id: string;
  /** The row's place in the list as it was made, from 1. */
  readonly n: number;
  readonly name: string;
  readonly status: string;
  readonly owner: string;
  readonly amount: number;
  readonly due: string;
  readonly [extra: string]: string | number;
}

export interface Column {
  readonly key: string;
  readonly label: string;
  /** In pixels. */
  readonly width: number;
}

/** The height of a row, and of the header, in both grids, in pixels. */
export const ROW_HEIGHT = 48;
export const HEADER_HEIGHT = 43;

const BASE: readonly Column[] = [
  { key: 'n', label: 'No', width: 90 },
  { key: 'name', label: 'Name', width: 220 },
  { key: 'status', label: 'Status', width: 110 },
  { key: 'owner', label: 'Owner', width: 170 },
  { key: 'amount', label: 'Amount', width: 130 },
  { key: 'due', label: 'Due', width: 130 },
];

const FIRST = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Faye', 'Gus', 'Hana', 'Ivo', 'Juno', 'Kai', 'Lia', 'Max', 'Nia', 'Otto', 'Pia'];
const LAST = ['Park', 'Ortiz', 'Varga', 'Lund', 'Moss', 'Reyes', 'Holm', 'Tan', 'Weber', 'Shaw', 'Novak', 'Quinn'];
const STATUS = ['Open', 'Waiting', 'Done'];

/** The choices of a row's selects, where a row draws selects: every status, and every owner a row may have. */
export const STATUSES: readonly string[] = STATUS;
export const OWNERS: readonly string[] = FIRST.flatMap((first) => LAST.map((last) => `${first} ${last}`));
/** A choice for each text, as a select takes its options. */
export const optionsOf = (texts: readonly string[]): { readonly value: string; readonly label: string }[] =>
  texts.map((text) => ({ value: text, label: text }));

/** The first `count` columns: the six of every table, then the numbered ones. */
export function columnsFor(count: number): Column[] {
  const numbered = Array.from({ length: Math.max(0, count - BASE.length) }, (_, at) => ({ key: `x${at}`, label: `X${at}`, width: 100 }));
  return [...BASE, ...numbered].slice(0, count);
}

/**
 * Numbers that look random and are the same on every run, each from 0 up to 1. Every step stays within 32 bits, so the numbers
 * never fall into a short loop: a list of a million rows holds a million different values.
 */
export function numbersFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** The same rows on every run: the names and amounts come from a generator that starts at the same number each time. */
export function makeRows(count: number, numbered: number): Row[] {
  const next = numbersFrom(7);
  const pick = (from: readonly string[]): string => from[Math.floor(next() * from.length) % from.length]!;
  return Array.from({ length: count }, (_, at) => {
    const row: Record<string, string | number> = {
      id: `r${at + 1}`,
      n: at + 1,
      name: `${pick(FIRST)} ${pick(LAST)} ${Math.floor(next() * 1e6)}`,
      status: STATUS[at % STATUS.length]!,
      owner: `${FIRST[at % FIRST.length]!} ${LAST[(at * 7) % LAST.length]!}`,
      amount: Math.round(next() * 1e7) / 100,
      due: `2026-${String(1 + (at % 12)).padStart(2, '0')}-${String(1 + (at % 28)).padStart(2, '0')}`,
    };
    for (let extra = 0; extra < numbered; extra++) row[`x${extra}`] = (at * 31 + extra * 17) % 1000;
    return row as Row;
  });
}

/** The rows the page holds; a server's list holds none. */
export const ROWS: Row[] = CASE.list === 'rows' ? makeRows(CASE.rows, Math.max(0, CASE.columns - BASE.length)) : [];

/** A row's height: 48 px, and in a list of three heights 96 px for one row in ten and 72 px for another. */
export function heightOf(row: Row): number {
  if (CASE.heights === 1) return ROW_HEIGHT;
  const last = row.n % 10;
  return last === 3 ? ROW_HEIGHT * 2 : last === 7 ? ROW_HEIGHT * 1.5 : ROW_HEIGHT;
}

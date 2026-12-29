import { untracked } from '@angular/core';
import type { NasTableAnswer, NasTableRequest, NasTableSortKey } from './table-source';

/** A cell's value as two rows are compared by it: a number, a text, or `null` when the row has none. */
type Comparable = number | bigint | string | null;

/** A date as its time and a boolean as 0 or 1; `null` for a missing value, `NaN` and an invalid date; anything else as its text. */
function comparable(value: unknown): Comparable {
  const plain = value instanceof Date ? value.getTime() : typeof value === 'boolean' ? Number(value) : value;
  if (plain === null || plain === undefined || (typeof plain === 'number' && Number.isNaN(plain))) return null;
  return typeof plain === 'number' || typeof plain === 'bigint' || typeof plain === 'string' ? plain : String(plain);
}

/** One column of a sort: every row's value in it, and the way it is sorted. */
interface SortColumn {
  readonly values: readonly Comparable[];
  readonly way: 1 | -1;
}

/** Each row's rank in one column: 0 for the least value, the same for equal values, and `distinct` for a row with no value. */
interface Ranked {
  readonly ranks: Uint32Array;
  readonly distinct: number;
}

/** The order of the language, and the same with case and accents left out. */
interface Collators {
  readonly whole: Intl.Collator;
  readonly base: Intl.Collator;
}

/** Ranks a column's numbers: sorted by the browser's own sort of numbers, and each row's found in them. */
function rankNumbers(values: readonly (number | null)[], numbers: number, ranks: Uint32Array): number {
  const ordered = new Float64Array(numbers);
  let held = 0;
  for (const value of values) if (value !== null) ordered[held++] = value;
  ordered.sort();
  let distinct = 0;
  for (let at = 0; at < held; at += 1) if (at === 0 || ordered[at] !== ordered[distinct - 1]) ordered[distinct++] = ordered[at]!;
  values.forEach((value, at) => {
    if (value === null) return;
    let low = 0;
    let high = distinct;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (ordered[middle]! < value) low = middle + 1;
      else high = middle;
    }
    ranks[at] = low;
  });
  return distinct;
}

// The language's order compares two texts by their characters' first-level weights (the letter, whatever its case or accent) from
// the start, and by case and accents only between texts that are the same on that level. Here each character's weight is asked of
// the language once, and the texts are split by the weight at one position after another (a three-way radix quicksort), which reads
// each character about once where a comparison sort compares two texts some twenty times each. Texts alike on every weight are
// then put in order by the language itself. This holds for texts whose characters each weigh for themselves, which the caller
// checks afterwards against the language. A text with half of a character pair, or with a character the first level passes over,
// is not put in order this way at all.
/** Puts the places of a column's texts in the order their characters' weights give. Answers `false` for texts it cannot order so. */
function orderByWeights(order: Uint32Array, texts: readonly string[], { whole, base }: Collators): boolean {
  const present = new Uint8Array(65536);
  const chars: string[] = [];
  for (const place of order) {
    const text = texts[place]!;
    for (let at = 0; at < text.length; at += 1) {
      const code = text.charCodeAt(at);
      if (present[code] === 1) continue;
      present[code] = 1;
      chars.push(text[at]!);
    }
  }
  for (const char of chars) {
    const code = char.charCodeAt(0);
    if ((code >= 0xd800 && code <= 0xdfff) || base.compare(char, '') === 0) return false;
  }
  chars.sort(base.compare);
  const weights = new Uint16Array(65536);
  let weight = 0;
  chars.forEach((char, at) => {
    if (at === 0 || base.compare(chars[at - 1]!, char) !== 0) weight += 1;
    weights[char.charCodeAt(0)] = weight;
  });
  const weightAt = (place: number, depth: number): number => {
    const text = texts[place]!;
    return depth < text.length ? weights[text.charCodeAt(depth)]! : 0;
  };
  const swap = (a: number, b: number): void => {
    const held = order[a]!;
    order[a] = order[b]!;
    order[b] = held;
  };
  /** Texts alike on every weight: in the language's order, which is asked nothing about two texts that are the same. */
  const alike = (from: number, to: number): void => {
    const first = texts[order[from]!];
    let same = true;
    for (let at = from + 1; at < to && same; at += 1) same = texts[order[at]!] === first;
    if (same) return;
    const group = Array.from(order.subarray(from, to));
    group.sort((a, b) => (texts[a] === texts[b] ? 0 : whole.compare(texts[a]!, texts[b]!)));
    order.set(group, from);
  };
  // The ranges still to split, each as its start, its end and the position its texts are read at.
  const todo = [0, order.length, 0];
  while (todo.length > 0) {
    let depth = todo.pop()!;
    let to = todo.pop()!;
    let from = todo.pop()!;
    while (to - from > 1) {
      const pivot = weightAt(order[(from + to) >>> 1]!, depth);
      let less = from;
      let more = to - 1;
      let at = from;
      while (at <= more) {
        const here = weightAt(order[at]!, depth);
        if (here < pivot) swap(at++, less++);
        else if (here > pivot) swap(at, more--);
        else at += 1;
      }
      todo.push(from, less, depth, more + 1, to, depth);
      from = less;
      to = more + 1;
      if (pivot === 0) {
        alike(from, to);
        break;
      }
      depth += 1;
    }
  }
  return true;
}

/** Ranks texts that stand in an order, the same rank for texts the language holds equal. Answers `null` when the order is not the language's. */
function rankInOrder(order: ArrayLike<number>, texts: readonly string[], whole: Intl.Collator, ranks: Uint32Array): number | null {
  let rank = 0;
  for (let at = 0; at < order.length; at += 1) {
    const now = texts[order[at]!]!;
    const before = at > 0 ? texts[order[at - 1]!]! : now;
    if (before !== now) {
      const way = whole.compare(before, now);
      if (way > 0) return null;
      if (way < 0) rank += 1;
    }
    ranks[order[at]!] = rank;
  }
  return order.length > 0 ? rank + 1 : 0;
}

/** Ranks a column's texts in the order of the language. */
function rankTexts(values: readonly (string | null)[], count: number, ranks: Uint32Array, collators: Collators): number | null {
  const order = new Uint32Array(count);
  let held = 0;
  values.forEach((value, at) => {
    if (value !== null) order[held++] = at;
  });
  const texts = values as readonly string[];
  const fast = orderByWeights(order, texts, collators) ? rankInOrder(order, texts, collators.whole, ranks) : null;
  if (fast !== null) return fast;
  const { whole } = collators;
  const compared = Array.from(order).sort((a, b) => (texts[a] === texts[b] ? 0 : whole.compare(texts[a]!, texts[b]!)));
  return rankInOrder(compared, texts, whole, ranks);
}

/** Ranks a column of numbers alone or of texts alone; `null` for a column that mixes them, or holds another kind of value. */
function ranksOf(values: readonly Comparable[], collators: Collators): Ranked | null {
  let numbers = 0;
  let texts = 0;
  for (const value of values) {
    if (typeof value === 'number') numbers += 1;
    else if (typeof value === 'string') texts += 1;
    else if (value !== null) return null;
  }
  if (numbers > 0 && texts > 0) return null;
  const ranks = new Uint32Array(values.length);
  const distinct =
    texts === 0
      ? rankNumbers(values as readonly (number | null)[], numbers, ranks)
      : rankTexts(values as readonly (string | null)[], texts, ranks, collators);
  if (distinct === null) return null;
  values.forEach((value, at) => {
    if (value === null) ranks[at] = distinct;
  });
  return { ranks, distinct };
}

/** The places laid out again by one column's ranks, each way, rows with no value last, and places of one rank in the order they stood. */
function laidOut(places: Uint32Array, { ranks, distinct }: Ranked, way: 1 | -1): Uint32Array {
  const group = (place: number): number => {
    const rank = ranks[place]!;
    return rank === distinct || way === 1 ? rank : distinct - 1 - rank;
  };
  const starts = new Uint32Array(distinct + 2);
  for (const place of places) starts[group(place) + 1]! += 1;
  for (let at = 1; at < starts.length; at += 1) starts[at]! += starts[at - 1]!;
  const out = new Uint32Array(places.length);
  for (const place of places) out[starts[group(place)]!++] = place;
  return out;
}

/** The rows' places in the order a comparison of two rows at a time gives: for a column that mixes kinds of values. */
function compared(count: number, columns: readonly SortColumn[], whole: Intl.Collator): number[] {
  const places = Array.from({ length: count }, (_, at) => at);
  return places.sort((a, b) => {
    for (const { values, way } of columns) {
      const x = values[a]!;
      const y = values[b]!;
      // A row with no value comes after every row that has one, whichever way the column is sorted.
      if (x === null || y === null) {
        if (x !== y) return x === null ? 1 : -1;
        continue;
      }
      const order = typeof x === 'string' || typeof y === 'string' ? whole.compare(String(x), String(y)) : x < y ? -1 : x > y ? 1 : 0;
      if (order !== 0) return way * order;
    }
    return 0;
  });
}

// Each cell is read once into a list of its column's values. A column of numbers alone or of texts alone is ranked, and the rows
// are laid out by rank, the last sort key first: no two rows are compared, so a million rows take a few passes over them. A
// column that mixes kinds of values is sorted by comparing its rows' values two at a time.
/** The rows in the order of a sort: its first key decides, the next breaks a tie, and rows that tie on every key keep their order. */
function sorted<Row>(rows: readonly Row[], sort: readonly NasTableSortKey[], collators: Collators): readonly Row[] {
  if (sort.length === 0) return rows;
  const columns: SortColumn[] = sort.map(({ key, dir }) => ({
    values: rows.map((row) => comparable((row as Record<string, unknown> | null | undefined)?.[key])),
    way: dir === 'asc' ? 1 : -1,
  }));
  const ranked: Ranked[] = [];
  for (const { values } of columns) {
    const next = ranksOf(values, collators);
    if (next === null) break;
    ranked.push(next);
  }
  let places: ArrayLike<number>;
  if (ranked.length === columns.length) {
    let order: Uint32Array = new Uint32Array(rows.length);
    for (let at = 0; at < order.length; at += 1) order[at] = at;
    for (let at = columns.length - 1; at >= 0; at -= 1) order = laidOut(order, ranked[at]!, columns[at]!.way);
    places = order;
  } else places = compared(rows.length, columns, collators.whole);
  const out = new Array<Row>(rows.length);
  for (let at = 0; at < out.length; at += 1) out[at] = rows[places[at]!]!;
  return out;
}

// A loader over rows the page already holds, for `tableSource({ load: localRows(rows) })`. Each request reads the rows as they are
// then (an array, or a function or signal that returns one), keeps the ones the host's `filter` keeps, sorts them by the request's
// sort and answers its page with the total. It answers inside a promise that is settled already, so the source takes its answer
// as it takes a server's. A request that was aborted is refused with the signal's reason. The rows are one flat list: a request for
// a row's children answers none.
/**
 * Returns a `load` function for `tableSource` that sorts, filters and pages rows you already have in memory.
 *
 * Pass an array, or a function or signal that returns the current array. The rows are read on every request, so call `refresh()`
 * on the source after they change. A column sorts by the property of the row that has the sort key's name: numbers and dates by
 * value, text in the order of the user's language, and rows without a value last. `filter` returns whether a row matches the
 * source's filter. It is called only when the source has a filter. Without it, every row matches.
 */
export function localRows<Row, F = unknown>(
  rows: readonly Row[] | (() => readonly Row[]),
  options: { readonly filter?: (row: Row, filter: NonNullable<F>) => boolean } = {},
): (request: NasTableRequest<F, unknown>) => Promise<NasTableAnswer<Row>> {
  const collators: Collators = { whole: new Intl.Collator(), base: new Intl.Collator(undefined, { sensitivity: 'base' }) };
  return async (request) => {
    request.signal.throwIfAborted();
    if (request.parentKey !== undefined) return { rows: [], total: 0 };
    // Read outside any effect or computed that asked for the rows, so a signal of rows never becomes a dependency of the caller.
    const all = typeof rows === 'function' ? untracked(rows) : rows;
    const keeps = options.filter;
    const filter = request.filter;
    const kept = keeps && filter !== null && filter !== undefined ? all.filter((row) => keeps(row, filter)) : all;
    const start = Math.max(0, request.start);
    return { rows: sorted(kept, request.sort, collators).slice(start, start + request.count), total: kept.length };
  };
}

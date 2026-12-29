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

// Each cell is read once into a list of its column's values, and the rows' places are sorted by those lists: a sort of a hundred
// thousand rows compares two rows some two million times, and reads a row for none of them.
/** The rows in the order of a sort: its first key decides, the next breaks a tie, and rows that tie on every key keep their order. */
function sorted<Row>(rows: readonly Row[], sort: readonly NasTableSortKey[], collator: Intl.Collator): readonly Row[] {
  if (sort.length === 0) return rows;
  const columns = sort.map(({ key, dir }) => ({
    values: rows.map((row) => comparable((row as Record<string, unknown> | null | undefined)?.[key])),
    way: dir === 'asc' ? 1 : -1,
  }));
  const places = rows.map((_, at) => at);
  places.sort((a, b) => {
    for (const { values, way } of columns) {
      const x = values[a]!;
      const y = values[b]!;
      // A row with no value comes after every row that has one, whichever way the column is sorted.
      if (x === null || y === null) {
        if (x !== y) return x === null ? 1 : -1;
        continue;
      }
      const order = typeof x === 'string' || typeof y === 'string' ? collator.compare(String(x), String(y)) : x < y ? -1 : x > y ? 1 : 0;
      if (order !== 0) return way * order;
    }
    return 0;
  });
  return places.map((at) => rows[at]!);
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
  const collator = new Intl.Collator();
  return async (request) => {
    request.signal.throwIfAborted();
    if (request.parentKey !== undefined) return { rows: [], total: 0 };
    // Read outside any effect or computed that asked for the rows, so a signal of rows never becomes a dependency of the caller.
    const all = typeof rows === 'function' ? untracked(rows) : rows;
    const keeps = options.filter;
    const filter = request.filter;
    const kept = keeps && filter !== null && filter !== undefined ? all.filter((row) => keeps(row, filter)) : all;
    const start = Math.max(0, request.start);
    return { rows: sorted(kept, request.sort, collator).slice(start, start + request.count), total: kept.length };
  };
}

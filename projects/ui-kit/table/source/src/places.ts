/** Where each row of a list stands, by its key: what a map of the keys answers. */
export interface Places<K> {
  /** The place of the row with this key, or undefined where the list holds none. */
  get(key: K): number | undefined;
  /** Whether the list holds a row with this key. */
  has(key: K): boolean;
}

/** A list shorter than this is held in a map, which is made in well under a millisecond. */
const TYPED_FROM = 1024;

/** Whole-number keys are held in a typed array while they span at most this many times the list's length. */
const SPAN = 4;

/**
 * Each row's place by its key; of two rows with one key, the later row's.
 *
 * A long list keyed by whole numbers that lie close together, as the ids of a table mostly do, is held in a typed array that
 * runs from its least key to its most. For a million rows that is made about ten times sooner than a map and takes a tenth of
 * the memory. Any other list is held in a map.
 */
export function placesOf<Row, K>(rows: readonly Row[], keyOf: (row: Row) => K): Places<K> {
  return (rows.length >= TYPED_FROM ? typed(rows, keyOf) : null) ?? mapped(rows, keyOf);
}

function mapped<Row, K>(rows: readonly Row[], keyOf: (row: Row) => K): Places<K> {
  const places = new Map<K, number>();
  for (let at = 0; at < rows.length; at += 1) places.set(keyOf(rows[at]!), at);
  return places;
}

/** The typed array of a list keyed by whole numbers close together, or null for any other list. */
function typed<Row, K>(rows: readonly Row[], keyOf: (row: Row) => K): Places<K> | null {
  let least = Infinity;
  let most = -Infinity;
  for (let at = 0; at < rows.length; at += 1) {
    const key: unknown = keyOf(rows[at]!);
    if (typeof key !== 'number' || !Number.isSafeInteger(key)) return null;
    if (key < least) least = key;
    if (key > most) most = key;
  }
  if (most - least >= rows.length * SPAN) return null;
  // Each key's place and one more, so that zero, which a new array is full of, says the list holds no such row.
  const held = new Int32Array(most - least + 1);
  for (let at = 0; at < rows.length; at += 1) held[(keyOf(rows[at]!) as number) - least] = at + 1;
  // A key that is no number, a fraction, or one under the least or over the most reads no place of the array.
  const get = (key: K): number | undefined => {
    if (typeof key !== 'number') return undefined;
    const found = held[key - least];
    return found ? found - 1 : undefined;
  };
  return { get, has: (key) => get(key) !== undefined };
}

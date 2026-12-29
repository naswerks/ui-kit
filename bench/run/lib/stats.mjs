/** The arithmetic of a run: the middle of several readings, and the verdict a ratio gives. */

/** Under this ratio of the kit's reading to AG Grid's the kit is ahead; over the other it is behind; between them, level. */
export const AHEAD_UNDER = 0.9;
export const BEHIND_OVER = 1.15;

/** The middle one of the readings that are numbers, or `null` when none is. */
export function middle(values) {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const half = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
}

/** Several readings as one: each of them, how many are numbers, their middle, the least and the most. */
export function summed(values) {
  const numbers = values.filter((value) => Number.isFinite(value));
  return {
    runs: values.map((value) => (Number.isFinite(value) ? value : null)),
    middle: middle(values),
    least: numbers.length > 0 ? Math.min(...numbers) : null,
    most: numbers.length > 0 ? Math.max(...numbers) : null,
  };
}

/**
 * The verdict on one reading, from the kit's middle over AG Grid's; where more is better, from AG Grid's over the kit's. Two zeros
 * are level, and a reading against a zero is behind. `null` when either side has no reading.
 */
export function judged(kit, ag, more = false) {
  if (kit === null || ag === null) return null;
  const [over, under] = more ? [ag, kit] : [kit, ag];
  if (over === 0 && under === 0) return { ratio: 1, verdict: 'level' };
  if (under === 0) return { ratio: null, verdict: 'behind' };
  const ratio = over / under;
  return { ratio, verdict: ratio < AHEAD_UNDER ? 'ahead' : ratio > BEHIND_OVER ? 'behind' : 'level' };
}

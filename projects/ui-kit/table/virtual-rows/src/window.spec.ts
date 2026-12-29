import { heightIndex, windowOf, type VirtualWindow } from './window';

/** Numbers that look random and are the same on every run. */
function numbersFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The window as a walk over every row from the first finds it: the measure the index is held to. `heights` holds each row's
 * measured height, or nothing for a row that counts as the usual one.
 */
function walked(
  heights: readonly (number | undefined)[],
  usual: number,
  top: number,
  height: number,
  slack: number,
  held: number,
): Omit<VirtualWindow, 'first' | 'last' | 'squeeze'> {
  const heightOf = (at: number): number => heights[at] ?? usual;
  let at = 0;
  let offset = 0;
  let heldTop = 0;
  const step = (): void => {
    if (at === held) heldTop = offset;
    offset += heightOf(at);
    at += 1;
  };
  let guessed = false;
  while (at < heights.length && offset + heightOf(at) <= top - slack) {
    guessed ||= heights[at] === undefined;
    step();
  }
  const start = at;
  const before = offset;
  while (at < heights.length && offset < top + height + slack) step();
  const end = at;
  const foot = offset;
  while (at < heights.length) step();
  const after = offset - foot;
  if (held < 0 || (held >= start && held < end)) return { start, end, before, after, guessed, held: null };
  const tall = heightOf(held);
  return held < start
    ? { start, end, before: before - tall, after, guessed, held: { at: held, shift: heldTop - (before - tall) } }
    : { start, end, before, after: after - tall, guessed, held: { at: held, shift: heldTop - foot } };
}

describe('the window of a list', () => {
  it('is the one a walk over every row finds, for two hundred lists of rows of any height, measured or not', () => {
    const next = numbersFrom(11);
    const below = (n: number): number => Math.floor(next() * n);
    const differing: string[] = [];
    for (let run = 0; run < 200; run += 1) {
      const count = below(400);
      const usual = 20 + below(40);
      const heights: (number | undefined)[] = Array.from({ length: count }, () => (next() < 0.6 ? 10 + below(90) : undefined));
      const index = heightIndex(count);
      heights.forEach((height, at) => height !== undefined && index.put(at, height));
      // Some rows are measured again at another height, as a row that wraps is.
      for (let again = 0; again < 8 && count > 0; again += 1) {
        const at = below(count);
        heights[at] = 10 + below(90);
        index.put(at, heights[at]!);
      }
      const whole = heights.reduce<number>((sum, each) => sum + (each ?? usual), 0);
      for (let ask = 0; ask < 25; ask += 1) {
        const height = 100 + below(700);
        const slack = below(500);
        // Above the list, over it, at a row's very edge, and past its end.
        const top =
          next() < 0.2 && count > 0
            ? index.upTo(below(count + 1), usual).sum - (next() < 0.5 ? slack : -slack - height)
            : below(whole + 600) - 300;
        const held = count === 0 || next() < 0.5 ? -1 : below(count);
        const found = windowOf({ index, usual, top, height, slack, held, loaded: () => true, room: Infinity });
        const wanted = walked(heights, usual, top, height, slack, held);
        // Field by field: the two name their fields in another order.
        const same =
          found.start === wanted.start &&
          found.end === wanted.end &&
          found.first === wanted.start &&
          found.last === wanted.end &&
          found.before === wanted.before &&
          found.after === wanted.after &&
          found.guessed === wanted.guessed &&
          found.squeeze === 1 &&
          found.held?.at === wanted.held?.at &&
          found.held?.shift === wanted.held?.shift;
        if (!same)
          differing.push(
            `run ${run}, ${count} rows, top ${top}, screen ${height}, slack ${slack}, held ${held}: ${JSON.stringify(found)} for ${JSON.stringify(wanted)}`,
          );
      }
    }
    expect(differing.slice(0, 3)).toEqual([]);
  });

  it('counts a row that is not measured at the usual height of the moment it is asked', () => {
    const index = heightIndex(1000);
    index.put(2, 100);
    expect(index.upTo(1000, 40)).toEqual({ sum: 999 * 40 + 100, measured: 1 });
    expect(index.upTo(1000, 50).sum).toBe(999 * 50 + 100);
    expect(index.find(40 + 40 + 99, 40), 'the tall row holds its last pixel').toBe(2);
    expect(index.find(40 + 40 + 100, 40), 'and the next row the one after').toBe(3);
    expect(index.find(-5, 40)).toBe(0);
    expect(index.find(1e12, 40), 'past the end').toBe(1000);
  });

  it('draws the rows on hand of the places near the screen, and says which places wait before and after them', () => {
    const index = heightIndex(1000);
    const window = windowOf({
      index,
      usual: 40,
      top: 4000,
      height: 400,
      slack: 0,
      held: -1,
      loaded: (at) => at >= 105 && at < 108,
      room: Infinity,
    });
    expect([window.start, window.first, window.last, window.end]).toEqual([100, 105, 108, 110]);
    expect([window.before, window.after]).toEqual([4000, 890 * 40]);
    const none = windowOf({ index, usual: 40, top: 4000, height: 400, slack: 0, held: -1, loaded: () => false, room: Infinity });
    expect([none.first, none.last], 'with no row on hand, every place waits').toEqual([110, 110]);
  });

  it('moves a held row past the places that wait between it and the rows drawn', () => {
    const index = heightIndex(1000);
    const window = windowOf({
      index,
      usual: 40,
      top: 4000,
      height: 400,
      slack: 0,
      held: 3,
      loaded: (at) => at === 3 || at >= 105,
      room: Infinity,
    });
    // Drawn above row 105, it takes row 3's place, 120 pixels down the list.
    expect(window.held).toEqual({ at: 3, shift: 120 - (105 * 40 - 40) });
    expect(window.before).toBe(4000 - 40);
  });

  it('draws a list taller than the browser allows squeezed into that height: its first row at the top, its last at the end, the middle half way', () => {
    const count = 1_000_000;
    const index = heightIndex(count);
    const room = 30_000_000;
    const at = (top: number): VirtualWindow =>
      windowOf({ index, usual: 48, top, height: 600, slack: 0, held: -1, loaded: () => true, room });
    const first = at(0);
    expect([first.start, first.before]).toEqual([0, 0]);
    expect(first.squeeze).toBeCloseTo((48_000_000 - 600) / (30_000_000 - 600), 9);
    const last = at(room - 600);
    expect([last.end, Math.round(last.after)]).toEqual([count, 0]);
    const middle = at((room - 600) / 2);
    expect(Math.abs(middle.start - count / 2)).toBeLessThan(10);
    for (const window of [first, middle, last, at(1234567), at(29_000_000)]) {
      const drawn = (window.end - window.start) * 48;
      expect(Math.round(window.before + drawn + window.after), 'the rows and the space around them fill the room').toBe(room);
    }
    const near = at(1_000_000);
    const listTop = 1_000_000 * near.squeeze;
    expect(near.before - 1_000_000, 'the row at the top of the screen is cut where the list has it').toBeCloseTo(
      near.start * 48 - listTop,
      6,
    );
  });

  it('draws a list that fits the room as it is', () => {
    const index = heightIndex(1000);
    const window = windowOf({ index, usual: 48, top: 4800, height: 600, slack: 0, held: -1, loaded: () => true, room: 30_000_000 });
    expect([window.squeeze, window.start, window.before, window.after]).toEqual([1, 100, 4800, 48_000 - 113 * 48]);
  });
});

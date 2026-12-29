import { heightIndex, windowOf, type NasVirtualWindow } from './window';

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
): Omit<NasVirtualWindow, 'first' | 'last' | 'squeeze'> {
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
    const found = windowOf({
      index,
      usual: 40,
      top: 4000,
      height: 400,
      slack: 0,
      held: -1,
      loaded: (at) => at >= 105 && at < 108,
      room: Infinity,
    });
    expect([found.start, found.first, found.last, found.end]).toEqual([100, 105, 108, 110]);
    expect([found.before, found.after]).toEqual([4000, 890 * 40]);
    const none = windowOf({ index, usual: 40, top: 4000, height: 400, slack: 0, held: -1, loaded: () => false, room: Infinity });
    expect([none.first, none.last], 'with no row on hand, every place waits').toEqual([110, 110]);
  });

  it('moves a held row past the places that wait between it and the rows drawn', () => {
    const index = heightIndex(1000);
    const found = windowOf({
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
    expect(found.held).toEqual({ at: 3, shift: 120 - (105 * 40 - 40) });
    expect(found.before).toBe(4000 - 40);
  });

  it('draws a list taller than the browser allows squeezed into that height: its first row at the top, its last at the end, the middle half way', () => {
    const count = 1_000_000;
    const index = heightIndex(count);
    const room = 30_000_000;
    const at = (top: number): NasVirtualWindow =>
      windowOf({ index, usual: 48, top, height: 600, slack: 0, held: -1, loaded: () => true, room });
    const first = at(0);
    expect([first.start, first.before]).toEqual([0, 0]);
    expect(first.squeeze).toBeCloseTo((48_000_000 - 600) / (30_000_000 - 600), 9);
    const last = at(room - 600);
    expect([last.end, Math.round(last.after)]).toEqual([count, 0]);
    const middle = at((room - 600) / 2);
    expect(Math.abs(middle.start - count / 2)).toBeLessThan(10);
    for (const found of [first, middle, last, at(1234567), at(29_000_000)]) {
      const drawn = (found.end - found.start) * 48;
      expect(Math.round(found.before + drawn + found.after), 'the rows and the space around them fill the room').toBe(room);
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
    const found = windowOf({ index, usual: 48, top: 4800, height: 600, slack: 0, held: -1, loaded: () => true, room: 30_000_000 });
    expect([found.squeeze, found.start, found.before, found.after]).toEqual([1, 100, 4800, 48_000 - 113 * 48]);
  });
});

describe('the window after another', () => {
  const index = heightIndex(1000);
  const ask = (top: number, more: { readonly list?: unknown; readonly measured?: number } = {}) => ({
    index,
    usual: 40,
    top,
    height: 400,
    slack: 400,
    held: -1,
    loaded: () => true,
    room: Infinity,
    ...more,
  });

  it('is the same window while the screen stays half the slack inside its rows', () => {
    const first = windowOf(ask(4000));
    expect([first.start, first.end]).toEqual([90, 120]);
    expect(windowOf(ask(4190), first)).toBe(first);
    expect(windowOf(ask(3810), first)).toBe(first);
  });

  it('is drawn further the way the scroll went: one and a half times the slack ahead of the screen, half of it behind', () => {
    const first = windowOf(ask(4000));
    const down = windowOf(ask(4210), first);
    expect([down.start, down.end, down.before, down.after]).toEqual([100, 131, 4000, 869 * 40]);
    const up = windowOf(ask(3790), first);
    expect([up.start, up.end]).toEqual([79, 110]);
    expect(windowOf(ask(4400), down), 'and that one holds for as far again').toBe(down);
  });

  it('is worked out afresh after a jump, with as much on either side', () => {
    const first = windowOf(ask(4000));
    expect(windowOf(ask(20_000), first)).toEqual(windowOf(ask(20_000)));
    expect(windowOf(ask(0), first)).toEqual(windowOf(ask(0)));
  });

  it('keeps its places and reads them again when the list has other rows or a height was measured', () => {
    const first = windowOf(ask(4000, { list: 'a', measured: 0 }));
    const other = windowOf(ask(4100, { list: 'b', measured: 0 }), first);
    expect(other).not.toBe(first);
    expect(other).toEqual(first);
    const measured = windowOf(ask(4100, { list: 'b', measured: 1 }), other);
    expect(measured).not.toBe(other);
    expect([measured.start, measured.end]).toEqual([90, 120]);
  });

  it('reaches the first and the last row, and is kept there', () => {
    const top = windowOf(ask(100), windowOf(ask(300)));
    expect(top.start).toBe(0);
    expect(windowOf(ask(0), top)).toBe(top);
    const end = windowOf(ask(1000 * 40 - 400), windowOf(ask(1000 * 40 - 700)));
    expect(end.end).toBe(1000);
    expect(windowOf(ask(1000 * 40 - 450), end)).toBe(end);
  });

  it('always holds the screen and half the slack around it, and never more rows than a fresh window, over two hundred scrolled lists', () => {
    const next = numbersFrom(23);
    const below = (n: number): number => Math.floor(next() * n);
    const wrong: string[] = [];
    for (let run = 0; run < 200; run += 1) {
      const count = 1 + below(600);
      const usual = 20 + below(40);
      const heights = heightIndex(count);
      for (let at = 0; at < count; at += 1) if (next() < 0.6) heights.put(at, 10 + below(120));
      const whole = heights.upTo(count, usual).sum;
      const height = 100 + below(700);
      const slack = below(600);
      let top = below(Math.max(1, whole));
      let was: NasVirtualWindow | undefined;
      for (let move = 0; move < 60; move += 1) {
        top = next() < 0.1 ? below(Math.max(1, whole)) : Math.max(0, Math.min(whole, top + below(400) - 200));
        // In every other list a row is measured between two scrolls, which moves the rows after it.
        if (run % 2 === 0 && next() < 0.1) heights.put(below(count), 10 + below(120));
        const found = windowOf(
          { index: heights, usual, top, height, slack, held: -1, loaded: () => true, room: Infinity, measured: move },
          was,
        );
        was = found;
        const all = heights.upTo(count, usual).sum;
        const head = heights.upTo(found.start, usual).sum;
        const tail = heights.upTo(found.end, usual).sum;
        const said = `run ${run}, move ${move}`;
        if (found.start > 0 && head > top - slack / 2) wrong.push(`${said}: the rows start ${head - top} px from the screen's top`);
        if (found.end < count && tail < top + height + slack / 2)
          wrong.push(`${said}: the rows end ${tail - top - height} px under the screen`);
        if (found.before !== head || Math.abs(found.after - (all - tail)) > 1e-6) wrong.push(`${said}: the space around the rows`);
        if (run % 2 === 1 && tail - head > height + 2 * slack + 2 * 130) wrong.push(`${said}: ${tail - head} px of rows drawn`);
      }
    }
    expect(wrong.slice(0, 3)).toEqual([]);
  });
});

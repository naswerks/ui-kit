// The arithmetic of a window of rows: which places are drawn for a scroll position, and the space the rest stand for. Kept apart
// from the part that reads the page, so it is proven on numbers alone.

/** The heights of a list's rows by place: a measured one as it is, any other as the usual height. */
export interface HeightIndex {
  /** How many places the list has. */
  readonly count: number;
  /** A place's measured height, or 0 while it has none. */
  measured(at: number): number;
  /** Takes a place's measured height. */
  put(at: number, height: number): void;
  /** The height of the places before `at`, and how many of them are measured. */
  upTo(at: number, usual: number): { readonly sum: number; readonly measured: number };
  /** How many places stand whole above the height `px`: the place that holds it, or the count when it is past the end. */
  find(px: number, usual: number): number;
}

// A tree of partial sums over the places (a Fenwick tree), one of the measured heights and one of how many are measured. A place not
// measured counts as the usual height at the time it is asked, so a change of the usual height changes nothing held here.
/** Makes the heights of a list of `count` places, none measured yet. Each call takes a time that grows with the logarithm of the count. */
export function heightIndex(count: number): HeightIndex {
  const own = new Float64Array(count);
  const sums = new Float64Array(count + 1);
  const counts = new Int32Array(count + 1);
  let top = 1;
  while (top * 2 <= count) top *= 2;
  return {
    count,
    measured: (at) => own[at] ?? 0,
    put(at, height) {
      if (at < 0 || at >= count) return;
      const by = height - own[at]!;
      const fresh = own[at] === 0 ? 1 : 0;
      own[at] = height;
      for (let i = at + 1; i <= count; i += i & -i) {
        sums[i]! += by;
        counts[i]! += fresh;
      }
    },
    upTo(at, usual) {
      let sum = 0;
      let measured = 0;
      for (let i = Math.min(Math.max(at, 0), count); i > 0; i -= i & -i) {
        sum += sums[i]!;
        measured += counts[i]!;
      }
      return { sum: sum + (Math.min(Math.max(at, 0), count) - measured) * usual, measured };
    },
    find(px, usual) {
      let at = 0;
      let left = px;
      for (let bit = top; bit > 0; bit >>= 1) {
        const to = at + bit;
        if (to > count) continue;
        const height = sums[to]! + (bit - counts[to]!) * usual;
        if (height <= left) {
          at = to;
          left -= height;
        }
      }
      return at;
    },
  };
}

/** The rows that virtual rows draw now, and the space the rows above and below them take. */
export interface NasVirtualWindow {
  /** The first place near the screen, and the place after the last. */
  readonly start: number;
  readonly end: number;
  /** Of those, the rows on hand that are drawn: from `first` up to `last`. The places before and after them wait for their rows. */
  readonly first: number;
  readonly last: number;
  readonly before: number;
  readonly after: number;
  /** Whether a row above the window was never measured, and so stands there by the usual height. */
  readonly guessed: boolean;
  /** The row that holds focus outside the window: its place, and how far it is moved from beside the window to where it belongs. */
  readonly held: { readonly at: number; readonly shift: number } | null;
  /** How many pixels of the list one pixel of scroll moves: 1, or more when the list is drawn squeezed into the height a browser allows. */
  readonly squeeze: number;
}

/** What a window is worked out from. */
export interface WindowAsk {
  readonly index: HeightIndex;
  /** The height a row not measured counts as. */
  readonly usual: number;
  /** How far the screen's top is below the first row's top, and how tall the screen is. */
  readonly top: number;
  readonly height: number;
  /** How far beyond the screen rows are drawn. */
  readonly slack: number;
  /** The place of the row that holds focus, or -1. */
  readonly held: number;
  /** Whether a place has its row on hand. */
  readonly loaded: (at: number) => boolean;
  /** The tallest the rows may be drawn. */
  readonly room: number;
  /** The list as it is now: a window is handed back as it was only for the same list. */
  readonly list?: unknown;
  /** How many times a height has been measured: the rows of a window stand where they stood only while it is the same. */
  readonly measured?: number;
}

/** What each window was worked out from. */
const MADE = new WeakMap<NasVirtualWindow, WindowAsk>();

// A list taller than `room` is drawn `room` tall, and the scroll is read as a share of the way through it: the first and the last
// row stand where a person expects them, and a pixel of scroll moves `squeeze` pixels of the list.
//
// Given the window before, a scroll that stays well inside its rows changes nothing: the page draws no row, and the browser lays
// nothing out. Once the screen comes within half the slack of the window's end, the next window is drawn further that way (one
// and a half times the slack ahead of the screen, half of it behind), so a steady scroll draws rows once in several frames and
// never more of them at a time. A jump, a list in another order and a squeezed list are worked out afresh.
/** The window for a scroll position. `was` is the window before it, when there was one. */
export function windowOf(ask: WindowAsk, was?: NasVirtualWindow): NasVirtualWindow {
  const { index, usual, top, height, slack, held, loaded, room } = ask;
  const count = index.count;
  const whole = index.upTo(count, usual).sum;
  const drawn = Math.min(whole, room);
  const squeeze = whole > drawn && drawn > height ? (whole - height) / (drawn - height) : 1;
  const at = top > 0 ? top * squeeze : top;
  const from = was ? MADE.get(was) : undefined;
  /** The window before was of this list's rows at this size of screen, so its places can be kept or moved on from. */
  const still =
    was !== undefined &&
    from !== undefined &&
    squeeze === 1 &&
    was.squeeze === 1 &&
    from.index === index &&
    from.usual === usual &&
    from.height === height &&
    from.slack === slack &&
    from.held === held &&
    from.room === room;
  // Where the rows of the window before stand now, by the heights as they are now.
  const head = still ? index.upTo(was.start, usual).sum : 0;
  const tail = still ? index.upTo(was.end, usual).sum : 0;
  const keep = slack / 2;
  const down = still && tail < at + height + keep && was.end < count;
  const up = still && head > at - keep && was.start > 0;
  let start: number;
  let end: number;
  if (still && !down && !up) {
    if (from.list === ask.list && from.measured === ask.measured) return was;
    // The same places, of a list whose rows or heights are to be read again.
    start = was.start;
    end = was.end;
  } else {
    // A screen that still shows rows of the window before has scrolled, and the way it went gets most of the slack.
    const one = still && up !== down && at + height > head && at < tail;
    const over = one ? (up ? 2 * slack - keep : keep) : slack;
    const under = one ? (down ? 2 * slack - keep : keep) : slack;
    start = index.find(at - over, usual);
    const reach = index.find(at + height + under, usual);
    end = Math.max(start, Math.min(count, index.upTo(reach, usual).sum >= at + height + under ? reach : reach + 1));
  }
  let first = start;
  while (first < end && !loaded(first)) first += 1;
  let last = first;
  while (last < end && loaded(last)) last += 1;
  const above = index.upTo(start, usual);
  const foot = index.upTo(end, usual).sum;
  // Squeezed, the rows drawn stand as far from the screen's top as they do in the whole list.
  const before = Math.max(0, above.sum - (at - top));
  const after = squeeze === 1 ? whole - foot : Math.max(0, drawn - before - (foot - above.sum));
  const guessed = above.measured < start;
  const places = { start, end, first, last, guessed, squeeze };
  let next: NasVirtualWindow;
  if (held < 0 || held >= count || (held >= start && held < end)) next = { ...places, before, after, held: null };
  else {
    // Drawn beside the rows of the window, where it takes its height from a spacer, and moved from there to its own place.
    const tall = index.measured(held) || usual;
    const heldTop = index.upTo(held, usual).sum;
    next =
      held < start
        ? {
            ...places,
            before: Math.max(0, before - tall),
            after,
            held: { at: held, shift: heldTop - (index.upTo(first, usual).sum - tall) },
          }
        : { ...places, before, after: Math.max(0, after - tall), held: { at: held, shift: heldTop - index.upTo(last, usual).sum } };
  }
  MADE.set(next, ask);
  return next;
}

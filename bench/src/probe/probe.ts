import type { Type } from '@angular/core';
import { CASE, shown } from '../app/case';
import { ROW_HEIGHT, ROWS, columnsFor, numbersFrom, type Row } from '../app/data';
import { handle } from '../app/handle';

/**
 * What the runner measures with, inside the page: one set of readings over either grid, so both are read by the same code. It is
 * handed to the runner as `bench` on the window.
 *
 * A reading that waits for rows gives up at its cap and answers `null`; it never waits for good.
 */

type Axis = 'x' | 'y';

const AG = CASE.grid === 'ag';

/** A viewport is full when less than this share of it is bare. */
const FULL = 0.02;
/** A frame shows a blank area when more than this share of the viewport is bare. */
const BLANK = 0.05;
/** A scroll runs at least this many frames, however long each takes. */
const LEAST_FRAMES = 12;

function one(selector: string, within: ParentNode = document): HTMLElement | null {
  return within.querySelector<HTMLElement>(selector);
}

const SCROLLER = AG ? '.ag-grid-viewport' : '[data-part="table-scroll"]';

/** The element whose scroll moves the rows. */
function scroller(): HTMLElement {
  const found = one(SCROLLER);
  if (!found) throw new Error('The grid has no scroller on the page.');
  return found;
}

/** The element whose scroll moves the grid along an axis. AG Grid moves sideways by its own bar where its viewport does not. */
function mover(axis: Axis): HTMLElement {
  const main = scroller();
  if (axis === 'y' || !AG || main.scrollWidth > main.clientWidth + 1) return main;
  return one('.ag-body-horizontal-scroll-viewport') ?? main;
}

/** The grid's outermost element: every element it draws is inside. */
function grid(): HTMLElement {
  return (AG ? one('ag-grid-angular') : null) ?? scroller();
}

/** Every row drawn, placeholders among them; the kit's two spacer rows are not rows. */
function rows(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(AG ? '.ag-row' : 'tbody tr:not([data-part="virtual-spacer"])')];
}

/**
 * The number of the row an element draws, `NaN` for a placeholder. The kit's rows carry it. AG Grid's rows carry the row's id
 * where the page gave one, and their first cell reads it otherwise.
 */
function numberOf(row: HTMLElement): number {
  if (!AG) return Number(row.dataset['n'] ?? NaN);
  const id = row.getAttribute('row-id') ?? '';
  if (/^r\d+$/.test(id)) return Number(id.slice(1));
  return Number(one('[col-id="n"]', row)?.textContent?.trim() || NaN);
}

const loaded = (row: HTMLElement): boolean => numberOf(row) > 0;

/** The part of the scroller rows show in: under the header, which both grids draw over its top. */
function view(): { top: number; bottom: number; left: number; right: number } {
  const area = scroller();
  const box = area.getBoundingClientRect();
  const header = (AG ? one('.ag-header', grid()) : one('thead', area))?.getBoundingClientRect().height ?? 0;
  return { top: box.top + header, bottom: box.top + area.clientHeight, left: box.left, right: box.left + area.clientWidth };
}

/** The rows that show in the viewport, each with its box. */
function inView(): { row: HTMLElement; box: DOMRect }[] {
  const { top, bottom } = view();
  return rows()
    .map((row) => ({ row, box: row.getBoundingClientRect() }))
    .filter(({ box }) => box.bottom > top + 1 && box.top < bottom - 1);
}

/**
 * The share of the viewport no loaded row covers: above the first and below the last of them, or along a row, before its first
 * cell with text and after its last. A placeholder row covers nothing.
 */
function bare(axis: Axis = 'y'): number {
  const { top, bottom, left, right } = view();
  const seen = inView().filter(({ row }) => loaded(row));
  if (seen.length === 0) return 1;
  if (axis === 'y') {
    const first = Math.min(...seen.map(({ box }) => box.top));
    const last = Math.max(...seen.map(({ box }) => box.bottom));
    return Math.min(1, (Math.max(0, first - top) + Math.max(0, bottom - last)) / (bottom - top));
  }
  const cells = [...seen[0]!.row.querySelectorAll<HTMLElement>(AG ? '.ag-cell' : 'td')]
    .filter((cell) => (cell.textContent ?? '').trim() !== '')
    .map((cell) => cell.getBoundingClientRect())
    .filter((box) => box.right > left + 1 && box.left < right - 1);
  if (cells.length === 0) return 1;
  const first = Math.min(...cells.map((box) => box.left));
  const last = Math.max(...cells.map((box) => box.right));
  return Math.min(1, (Math.max(0, first - left) + Math.max(0, right - last)) / (right - left));
}

/** Whether the viewport shows loaded rows from top to bottom, and no placeholder. A grid that is not drawn yet shows none. */
function full(): boolean {
  return one(SCROLLER) !== null && bare() < FULL && inView().every(({ row }) => loaded(row));
}

/** The number of the row at the top of the viewport, or `null` when none is loaded there. */
function topRow(): number | null {
  const edge = view().top + 2;
  const at = inView().find(({ row, box }) => box.top <= edge && box.bottom > edge && loaded(row));
  return at ? numberOf(at.row) : null;
}

/** The greatest row number in the viewport, or `null` when no row is loaded. */
function lastRow(): number | null {
  const numbers = inView()
    .filter(({ row }) => loaded(row))
    .map(({ row }) => numberOf(row));
  return numbers.length > 0 ? Math.max(...numbers) : null;
}

const elements = (): number => grid().querySelectorAll('*').length;

function frame(): Promise<number> {
  return new Promise((done) => requestAnimationFrame(done));
}

/** Settles once the frame that is being made has been painted. */
function painted(): Promise<number> {
  return new Promise((done) =>
    requestAnimationFrame(() => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        done(performance.now());
      };
      channel.port2.postMessage(0);
    }),
  );
}

/** The milliseconds from `start` to the first painted frame in which `test` holds, or `null` once `capMs` have passed. */
async function until(test: () => boolean, capMs: number, start = performance.now()): Promise<number | null> {
  for (;;) {
    const at = await painted();
    if (test()) return at - start;
    if (at - start > capMs) return null;
  }
}

/** Moves a scroller one step along an axis and answers the way it went: it turns round at either end. */
function step(area: HTMLElement, axis: Axis, px: number, way: number): number {
  const at = axis === 'y' ? area.scrollTop : area.scrollLeft;
  const room = axis === 'y' ? area.scrollHeight - area.clientHeight : area.scrollWidth - area.clientWidth;
  const next = at + px * way > room ? -1 : at + px * way < 0 ? 1 : way;
  if (axis === 'y') area.scrollTop = at + px * next;
  else area.scrollLeft = at + px * next;
  return next;
}

function middle(sorted: readonly number[], share: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
}

/** The cell of a row under a column: AG Grid names each cell's column, the kit's cells stand in the columns' order. */
function cellOf(row: HTMLElement, key: string): HTMLElement | null {
  if (AG) return one(`[col-id="${key}"]`, row);
  const at = columnsFor(CASE.columns).findIndex((column) => column.key === key);
  return (row as HTMLTableRowElement).cells[at] ?? null;
}

/** Whether the row with a number shows a value in a column, read by its digits alone. */
function shows(n: number, key: string, value: number): boolean {
  const row = inView().find((each) => numberOf(each.row) === n)?.row;
  const text = row ? (cellOf(row, key)?.textContent ?? '') : '';
  return text.replace(/\D/g, '') === String(value).replace(/\D/g, '');
}

/** The changed rows of a stream that is about to run, and how many a second it puts in. */
let queued: { readonly rows: readonly Row[]; readonly perSecond: number } | null = null;
/** The amount the first row is given in each frame of a stream, counted up from here. */
const STREAM_MARK = 7_000_001;

const probe = {
  /** Draws the grid and answers the milliseconds until its rows are painted. */
  mount(grid: Type<unknown>, capMs: number): Promise<number | null> {
    const start = performance.now();
    shown.set(grid);
    return until(full, capMs, start);
  },

  /** What the grid has drawn: the scroll range along both axes, how many elements, how many rows. */
  facts(): { height: number; width: number; elements: number; rows: number } {
    return { height: scroller().scrollHeight, width: mover('x').scrollWidth, elements: elements(), rows: rows().length };
  },

  /**
   * Where the grid stands, for the note the runner writes when a reading found no rows: how far it is scrolled, which rows are
   * drawn and how far the nearest of them is from the viewport (0 when one shows), how many rows the grid holds, and the heights
   * of the kit's two spacer rows.
   */
  look(): {
    at: number;
    of: number;
    drawn: number;
    first: number | null;
    last: number | null;
    away: number;
    held: number;
    spacers: number[];
  } {
    const area = scroller();
    const { top, bottom } = view();
    const on = rows().filter(loaded);
    const numbers = on.map(numberOf);
    const away = on.map((row) => {
      const box = row.getBoundingClientRect();
      return box.bottom <= top ? box.bottom - top : box.top >= bottom ? box.top - bottom : 0;
    });
    return {
      at: Math.round(area.scrollTop),
      of: area.scrollHeight - area.clientHeight,
      drawn: on.length,
      first: numbers.length > 0 ? Math.min(...numbers) : null,
      last: numbers.length > 0 ? Math.max(...numbers) : null,
      away: away.length > 0 ? Math.round(away.reduce((near, each) => (Math.abs(each) < Math.abs(near) ? each : near))) : 0,
      held: handle.ids().length,
      spacers: [...document.querySelectorAll<HTMLElement>('[data-part="virtual-spacer"] td')].map((cell) =>
        Math.round(cell.getBoundingClientRect().height),
      ),
    };
  },

  /** To the first row and the first column, and the milliseconds until the rows there are painted. */
  home(capMs: number): Promise<number | null> {
    scroller().scrollTop = 0;
    mover('x').scrollLeft = 0;
    return until(full, capMs);
  },

  /**
   * A steady scroll with nothing read between its steps, for the processor time the runner takes around it: `px` a frame along
   * an axis, for `frames` frames or until `capMs` have passed, and no fewer than twelve. Answers the frames run, how far apart
   * they were, and how far the grid moved.
   */
  async scroll(
    axis: Axis,
    px: number,
    frames: number,
    capMs: number,
  ): Promise<{ frames: number; p50: number; p95: number; moved: number }> {
    const area = mover(axis);
    const from = axis === 'y' ? area.scrollTop : area.scrollLeft;
    const gaps: number[] = [];
    let way = 1;
    let last = await frame();
    const start = performance.now();
    while (gaps.length < frames && (gaps.length < LEAST_FRAMES || performance.now() - start < capMs)) {
      way = step(area, axis, px, way);
      const now = await frame();
      gaps.push(now - last);
      last = now;
    }
    const sorted = [...gaps].sort((a, b) => a - b);
    const moved = Math.abs((axis === 'y' ? area.scrollTop : area.scrollLeft) - from);
    return { frames: gaps.length, p50: middle(sorted, 0.5), p95: middle(sorted, 0.95), moved };
  },

  /**
   * The same scroll, read after every painted frame: the share of frames that show a blank area, the barest of them, and the
   * most elements the grid held.
   */
  async blanks(
    axis: Axis,
    px: number,
    frames: number,
    capMs: number,
  ): Promise<{ frames: number; share: number; worst: number; elements: number }> {
    const area = mover(axis);
    const read: number[] = [];
    let most = elements();
    let way = 1;
    const start = performance.now();
    while (read.length < frames && (read.length < LEAST_FRAMES || performance.now() - start < capMs)) {
      way = step(area, axis, px, way);
      await painted();
      read.push(bare(axis));
      if (read.length % 5 === 0) most = Math.max(most, elements());
    }
    return {
      frames: read.length,
      share: read.filter((share) => share > BLANK).length / read.length,
      worst: Math.max(...read),
      elements: most,
    };
  },

  /**
   * Whether rows keep their place as the list scrolls: from the middle of the list, `frames` frames up, into rows no one has
   * seen, then as many down. A row drawn before and after a step should have moved by the step and nothing else. Answers the
   * share of frames in which one moved more than a pixel off, on the way up and on the way down, and the farthest any did.
   */
  async drift(
    px: number,
    frames: number,
    capMs: number,
  ): Promise<{ frames: number; share: number; up: number; down: number; worst: number } | null> {
    const area = scroller();
    area.scrollTop = Math.floor((area.scrollHeight - area.clientHeight) / 2);
    if ((await until(full, capMs)) === null) return null;
    const tops = (): Map<number, number> =>
      new Map(
        inView()
          .filter(({ row }) => loaded(row))
          .map(({ row, box }) => [numberOf(row), box.top] as const),
      );
    const off = { up: 0, down: 0 };
    let worst = 0;
    for (const way of ['up', 'down'] as const) {
      const by = way === 'up' ? -px : px;
      for (let at = 0; at < frames; at++) {
        const before = tops();
        area.scrollTop += by;
        await painted();
        let moved = 0;
        for (const [n, top] of tops()) {
          const was = before.get(n);
          if (was !== undefined) moved = Math.max(moved, Math.abs(top - was + by));
        }
        worst = Math.max(worst, moved);
        if (moved > 1) off[way] += 1;
      }
    }
    return { frames: 2 * frames, share: (off.up + off.down) / (2 * frames), up: off.up / frames, down: off.down / frames, worst };
  },

  /** A jump with the scroll bar to the middle or the end of the list: the milliseconds until rows are painted, and which rows. */
  async jump(where: 'middle' | 'end', capMs: number): Promise<{ ms: number | null; top: number | null; last: number | null }> {
    const area = scroller();
    const start = performance.now();
    area.scrollTop = where === 'end' ? area.scrollHeight : Math.floor((area.scrollHeight - area.clientHeight) / 2);
    const ms = await until(full, capMs, start);
    return { ms, top: topRow(), last: lastRow() };
  },

  /** A jump to a row by its place, in a list of rows 48 px tall. */
  async toRow(index: number, capMs: number): Promise<{ ms: number | null; top: number | null }> {
    const start = performance.now();
    scroller().scrollTop = index * ROW_HEIGHT;
    const ms = await until(full, capMs, start);
    return { ms, top: topRow() };
  },

  /**
   * The scroll bar dragged to a row in `steps` steps, one a frame: the milliseconds the drag took, the milliseconds from letting
   * go until rows are painted, and the row at the top.
   */
  async drag(index: number, steps: number, capMs: number): Promise<{ spent: number; ms: number | null; top: number | null }> {
    const area = scroller();
    const from = area.scrollTop;
    const to = index * ROW_HEIGHT;
    const start = performance.now();
    for (let at = 1; at <= steps; at++) {
      area.scrollTop = from + ((to - from) * at) / steps;
      await frame();
    }
    const spent = performance.now() - start;
    const ms = await until(full, capMs);
    return { spent, ms, top: topRow() };
  },

  /** A steady scroll down a server's list: the share of painted frames that show a placeholder or a blank area. */
  async walk(px: number, frames: number): Promise<{ frames: number; share: number }> {
    const area = scroller();
    let holes = 0;
    for (let at = 0; at < frames; at++) {
      area.scrollTop += px;
      await painted();
      if (!full()) holes += 1;
    }
    return { frames, share: holes / frames };
  },

  /** A sort from the top of the list: the milliseconds until another row is painted at the top. */
  sort(key: string, dir: 'asc' | 'desc', capMs: number): Promise<number | null> {
    const was = topRow();
    const start = performance.now();
    handle.sort(key, dir);
    return until(() => full() && topRow() !== was, capMs, start);
  },

  /** A filter: the milliseconds until the list has another length and its rows are painted. */
  filter(key: string, text: string, capMs: number): Promise<number | null> {
    const area = scroller();
    const was = area.scrollHeight;
    const start = performance.now();
    handle.filter(key, text);
    return until(() => area.scrollHeight !== was && full(), capMs, start);
  },

  /**
   * The first `count` rows changed with one call each, their amounts set to `mark` and on: the milliseconds until the first row
   * shows its new amount.
   */
  update(count: number, mark: number, capMs: number): Promise<number | null> {
    const start = performance.now();
    for (let at = 0; at < count; at++) handle.update({ ...ROWS[at]!, amount: mark + at });
    return until(() => shows(1, 'amount', mark), capMs, start);
  },

  /** How many of the page's rows there are, and how many different names and amounts they hold: what a sort is measured on. */
  distinct(): { rows: number; names: number; amounts: number } {
    return {
      rows: ROWS.length,
      names: new Set(ROWS.map((row) => row.name)).size,
      amounts: new Set(ROWS.map((row) => row.amount)).size,
    };
  },

  /**
   * Makes the changed rows of a stream before it runs, so the stream's time is the grid's alone: `perSecond` rows a second for
   * `seconds`, from all over the list, each with another amount. The same rows on every run.
   */
  streamReady(perSecond: number, seconds: number): number {
    const next = numbersFrom(11);
    const rows = Array.from({ length: Math.round(perSecond * seconds) }, (_, at) => ({
      ...ROWS[Math.floor(next() * ROWS.length) % ROWS.length]!,
      amount: at,
    }));
    queued = { rows, perSecond };
    return rows.length;
  },

  /**
   * Runs the stream made ready: in each frame the rows that are due by then are put in, one call each, and the first row with
   * them, its amount counted up, so the screen shows the stream. A grid that falls behind is given what it missed in the next
   * frame. Answers the frames run, the rows put in, the seconds it took and the amount the first row was given last.
   */
  async stream(): Promise<{ frames: number; sent: number; seconds: number; last: number } | null> {
    const stream = queued;
    queued = null;
    if (!stream) return null;
    const first = ROWS[0]!;
    const start = performance.now();
    let sent = 0;
    let frames = 0;
    let last = STREAM_MARK;
    while (sent < stream.rows.length) {
      const due = Math.min(stream.rows.length, Math.ceil(((performance.now() - start) / 1000) * stream.perSecond) + 1);
      for (; sent < due; sent++) handle.stream(stream.rows[sent]!);
      last = STREAM_MARK + frames;
      handle.stream({ ...first, amount: last });
      frames += 1;
      await frame();
    }
    return { frames, sent, seconds: (performance.now() - start) / 1000, last };
  },

  /** The milliseconds until the row with a number shows a value in a column. */
  seen(n: number, key: string, value: number, capMs: number): Promise<number | null> {
    return until(() => shows(n, key, value), capMs);
  },

  /** The same change with one call for all the rows; `null` at once where the grid has no such call. */
  updateAll(count: number, mark: number, capMs: number): Promise<number | null> {
    const put = handle.updateAll;
    if (!put) return Promise.resolve(null);
    const start = performance.now();
    put(ROWS.slice(0, count).map((row, at) => ({ ...row, amount: mark + at })));
    return until(() => shows(1, 'amount', mark), capMs, start);
  },

  /**
   * A server's list visited block by block, `count` blocks of `size` rows, each waited for: how many never showed their rows
   * within `capMs`, and how many rows the grid holds at the end.
   */
  async blocks(count: number, size: number, capMs: number): Promise<{ stalled: number; kept: number }> {
    const area = scroller();
    let stalled = 0;
    for (let block = 1; block <= count; block++) {
      area.scrollTop = block * size * ROW_HEIGHT;
      if ((await until(full, capMs)) === null) stalled += 1;
    }
    return { stalled, kept: handle.ids().length };
  },

  /**
   * A server's list read page after page, a page of `size` rows a step, until row `want` is on screen or `capMs` have passed: the
   * milliseconds it took, the last row reached, how many rows the grid holds and how many of them it holds twice.
   */
  async pages(want: number, size: number, capMs: number): Promise<{ ms: number; last: number | null; held: number; twice: number }> {
    const area = scroller();
    const start = performance.now();
    while ((lastRow() ?? 0) < want && performance.now() - start < capMs) {
      area.scrollTop = Math.min(area.scrollTop + size * ROW_HEIGHT, area.scrollHeight - area.clientHeight);
      await until(full, 3000);
    }
    const ids = handle.ids();
    return { ms: performance.now() - start, last: lastRow(), held: ids.length, twice: ids.length - new Set(ids).size };
  },
};

export type Probe = Omit<typeof probe, 'mount'> & { mount(capMs: number): Promise<number | null> };

/** Hands the readings to the runner, with the grid the page is to draw. */
export function installProbe(grid: Type<unknown>): void {
  const ready: Probe = { ...probe, mount: (capMs) => probe.mount(grid, capMs) };
  (globalThis as unknown as { bench: Probe }).bench = ready;
}

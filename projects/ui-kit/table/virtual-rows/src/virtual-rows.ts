import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterEveryRender,
  afterNextRender,
  afterRenderEffect,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  isDevMode,
  signal,
  untracked,
  type Signal,
} from '@angular/core';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable, NasTableSource } from '@naswerks/ui-kit/table/source';
import { heightIndex, windowOf, type HeightIndex, type NasVirtualWindow } from './window';

/** A list of rows that each have a `key`, such as the one `groupRows` returns. */
export interface NasVirtualList<Item> {
  /** The rows, in the order they are shown. */
  readonly rows: Signal<readonly Item[]>;
}

/** The list a window is drawn of, whatever holds it: how many places it has, and the row at each. */
interface Places<Row> {
  readonly count: number;
  /** The row at a place, or `undefined` while it is not on hand. */
  at(at: number): Row | undefined;
  /** A row's key as text. */
  keyOf(row: Row): string;
  /** Calls `each` with every row on hand and its place, in the list's order. */
  each(each: (row: Row, at: number) => void): void;
  /** The place of the row with this key, as its row gave it and as text; -1 when it has none. */
  placeOf(key: unknown, text: string): number;
  /** Whether the list holds a row with this key, as its row gave it. */
  has(key: unknown): boolean;
  /** Whether the rows are a source's own: the table then knows each row's place by itself. */
  readonly source: boolean;
  /** What every row on hand keeps its place under, as rows land around it; `null` when any change may move a row. */
  readonly order: unknown;
  /** The rows on hand, in the list's order. */
  readonly rows: readonly Row[];
  /** The place in the whole list of the first place here: a source in pages mode holds one page of it. */
  readonly from: number;
}

/** Whether two windows draw the same rows in the same places. */
function sameWindow(a: NasVirtualWindow, b: NasVirtualWindow): boolean {
  return (
    a.start === b.start &&
    a.end === b.end &&
    a.first === b.first &&
    a.last === b.last &&
    a.before === b.before &&
    a.after === b.after &&
    a.guessed === b.guessed &&
    a.squeeze === b.squeeze &&
    a.held?.at === b.held?.at &&
    a.held?.shift === b.held?.shift
  );
}

/** Whether two lists hold rows of the same keys in the same order: a row put in place of another with its key moves nothing. */
function sameOrder<Row>(a: readonly Row[], b: readonly Row[], keyOf: (row: Row) => string): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let at = 0; at < a.length; at += 1) if (a[at] !== b[at] && keyOf(a[at]!) !== keyOf(b[at]!)) return false;
  return true;
}

/** Whether two maps hold the same keys at the same places. */
function samePlaces(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [key, at] of a) if (b.get(key) !== at) return false;
  return true;
}

/** The row that holds focus: its key as its row gave it, and as text. */
interface Focused {
  readonly key: unknown;
  readonly text: string;
}

/** `compareDocumentPosition`'s answer for a node that comes after, and not inside. */
const FOLLOWS = 4;

/** The longest list whose measured rows are all found again at once when its order changes. */
const FOUND_AT_ONCE = 100_000;

/** The tallest each document's browser draws an element, once measured. */
const TALLEST = new WeakMap<Document, number>();

/** A part of the page that takes the keys a screen of rows is turned with for itself. */
const TAKES_KEYS = 'input, textarea, select, [contenteditable]';

/**
 * Only draws the rows on screen, so long tables stay fast.
 *
 * Each row is measured as it draws, by
 * its key, so rows of different heights (a wrapped line, an open row) never make the window jump; a row not yet drawn counts as the
 * middle one of those measured, a height that stays as it is while such rows stand above the window. What the page draws under a row (its open details, its children) counts in that row's height. The row that
 * holds focus stays drawn, in its own place, wherever the list is scrolled to: a person who edits a cell is never put out of it. The window follows whatever scrolls the table: its scroll area, a scroller of the page's own, or the page.
 * The page binds the table's source again, `[nasVirtualRows]="source"`, and its `@for` reads `rows()` (`#shown="nasVirtualRows"`). In
 * print every row is drawn. Over a source in `blocks` mode a row that is not loaded yet is drawn as a placeholder row. Bound to what
 * `groupRows` returns, the window is of the groups' headings and rows together.
 */
@Component({
  selector: 'tbody[nasVirtualRows]',
  exportAs: 'nasVirtualRows',
  templateUrl: './virtual-rows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'data-part': 'virtual-rows',
    // Squeezed, the rows move on the screen faster than the scroll: a browser that holds what it shows in place as the page changes
    // above it (scroll anchoring) would undo that, so no row here is taken for what to hold.
    '[style.overflow-anchor]': "window().squeeze > 1 ? 'none' : null",
    '(focusin)': 'entered($event)',
    '(focusout)': 'left($event)',
  },
})
export class NasVirtualRows<Row = unknown, K = unknown, F = unknown> {
  /** The table source, or what `groupRows` returns. */
  readonly nasVirtualRows = input.required<NasTableSource<Row, K, F> | NasVirtualList<Row>>();
  /** How many extra rows to draw above and below the screen. @default 10 */
  readonly overscan = input(10);
  /** A guess of the row height, in pixels. @default 41 */
  readonly estimate = input(41);

  private readonly table = inject(NasTable);
  private readonly area = inject(NasTableScroll, { optional: true });
  private readonly doc = inject(DOCUMENT);
  private readonly app = inject(ApplicationRef);
  private readonly host = inject<ElementRef<HTMLTableSectionElement>>(ElementRef).nativeElement;
  private readonly drawn = contentChildren(NasTableRow, { descendants: true });
  /** Each measured row's height, by its key as text. A list in another order finds each row's height again by it. */
  private readonly heights = new Map<string, number>();
  /** Counts the measurements taken, so what reads the heights reads them again. */
  private readonly measured = signal(0);
  /** A height has changed since the middle one was last worked out. */
  private unsettled = false;
  private readonly focused = signal<Focused | null>(null, { equal: (a, b) => a?.text === b?.text });
  /** The table rows moved to the held row's place, and by how much. */
  private moved: { readonly rows: readonly HTMLElement[]; readonly shift: number } = { rows: [], shift: 0 };
  private readonly view = signal({ top: 0, height: 900 });
  private readonly printing = signal(false);
  private readonly columnsHeld = signal(1);
  // A browser lays an element out no taller than a height of its own (some 33 million pixels in one, half that in another), measured
  // once the part is drawn. Room is left under it for what stands around the rows.
  /** The tallest the rows may be drawn. A list taller than it is drawn squeezed into it. */
  private readonly room = signal(Infinity);

  protected readonly columns = this.columnsHeld.asReadonly();
  /** The height a row not measured yet counts as, once some are: the middle one of theirs, which one tall row does not move. */
  private readonly middle = signal<number | null>(null);
  protected readonly usual = computed(() => this.middle() ?? this.estimate());

  private readonly list = computed<Places<Row>>(() => {
    const given = this.nasVirtualRows();
    if (given instanceof NasTableSource) {
      const source = given as NasTableSource<Row, K, F>;
      // The source's own list, read anew at every change and never kept: reading `rows` would have the source copy the whole
      // list for the next row put in, so a stream of changed rows would cost by the length of the list.
      const rows = source.ɵheld();
      const blocks = source.mode === 'blocks';
      const from = source.mode === 'pages' ? source.start() : 0;
      const keyOf = (row: Row): string => String(source.keyFor(row));
      return {
        count: source.placeCount(),
        at: (at) => source.rowAt(at),
        keyOf,
        each: (each) => (blocks ? rows.forEach((row) => each(row, source.indexOf(source.keyFor(row)))) : rows.forEach(each)),
        placeOf: (key, text) => {
          const at = source.indexOf(key as K);
          if (at >= 0) return at - from;
          // A page may hand its rows another form of the key than the source's own: found by its text.
          const row = rows.find((each) => keyOf(each) === text);
          return row === undefined ? -1 : source.indexOf(source.keyFor(row)) - from;
        },
        has: (key) => source.indexOf(key as K) >= 0,
        source: true,
        // In blocks mode a page that lands puts rows in places that were empty: no row on hand moves until the list is asked anew.
        order: blocks ? source.question() : null,
        rows,
        from,
      };
    }
    const rows = given.rows();
    const keyOf = (row: Row): string => String((row as { readonly key?: unknown }).key);
    let places: Map<string, number> | null = null;
    const placeOf = (text: string): number => (places ??= new Map(rows.map((row, at) => [keyOf(row), at] as const))).get(text) ?? -1;
    return {
      count: rows.length,
      at: (at) => rows[at],
      keyOf,
      each: (each) => rows.forEach(each),
      placeOf: (_, text) => placeOf(text),
      has: (key) => placeOf(String(key)) >= 0,
      source: false,
      order: null,
      rows,
      from: 0,
    };
  });

  /** The heights last made, and the list they were made of. */
  private made: { readonly index: HeightIndex; readonly count: number; readonly order: unknown; readonly rows: readonly Row[] } | null =
    null;

  /** Each place's height. A list in another order makes it anew, every measured row found again by its key. */
  private readonly index = computed(() => {
    const list = this.list();
    const made = this.made;
    // A row put in place of another with its key moves no row: the heights stay as they are.
    const same =
      made !== null &&
      made.count === list.count &&
      (list.order !== null ? made.order === list.order : made.order === null && sameOrder(made.rows, list.rows, list.keyOf));
    if (made && same) {
      this.made = { ...made, rows: list.rows };
      return made.index;
    }
    const index = heightIndex(list.count);
    // In a longer list each measured row takes its height again as it is next drawn (`measure`), and counts as the usual height
    // until then, as a row never drawn does: looking every row up would take longer than the sort that moved them.
    if (this.heights.size > 0 && list.count <= FOUND_AT_ONCE)
      list.each((row, at) => {
        const height = this.heights.get(list.keyOf(row));
        if (height !== undefined) index.put(at, height);
      });
    this.made = { index, count: list.count, order: list.order, rows: list.rows };
    return index;
  });

  /** The place of the row that holds focus, or -1. */
  private readonly heldAt = computed(() => {
    const focused = this.focused();
    return focused === null ? -1 : this.list().placeOf(focused.key, focused.text);
  });

  /** The window last worked out: a scroll that stays well inside its rows keeps it as it is. */
  private windowWas: NasVirtualWindow | undefined;

  /** The rows that are drawn, and the space above and below them. */
  readonly window = computed<NasVirtualWindow>(
    () => {
      const list = this.list();
      if (this.printing()) {
        this.windowWas = undefined;
        return { start: 0, end: list.count, first: 0, last: list.count, before: 0, after: 0, guessed: false, held: null, squeeze: 1 };
      }
      const usual = this.usual();
      const next = windowOf(
        {
          index: this.index(),
          usual,
          ...this.view(),
          slack: this.overscan() * usual,
          held: this.heldAt(),
          loaded: (at) => list.at(at) !== undefined,
          room: this.room(),
          list,
          measured: this.measured(),
        },
        this.windowWas,
      );
      this.windowWas = next;
      return next;
    },
    { equal: sameWindow },
  );

  /** The visible rows, to loop over with `@for`. */
  readonly rows = computed<readonly Row[]>(() => {
    const list = this.list();
    const shown: Row[] = [];
    if (this.printing()) {
      list.each((row) => shown.push(row));
      return shown;
    }
    const { first, last, held } = this.window();
    for (let at = first; at < last; at += 1) shown.push(list.at(at)!);
    const row = held ? list.at(held.at) : undefined;
    if (row === undefined) return shown;
    return held!.at < first ? [row, ...shown] : [...shown, row];
  });

  /** The keys of the rows drawn, in their order: the same for as long as rows are only put in place of others with their keys. */
  private readonly drawnKeys = computed(() => {
    const list = this.list();
    return this.rows()
      .map((row) => list.keyOf(row))
      .join('\n');
  });

  /** The places near the screen whose rows are not on hand: drawn as placeholder rows, before and after the rows that are. */
  protected readonly waiting = computed(() => {
    if (this.printing()) return { before: [], after: [] };
    const { start, end, first, last } = this.window();
    const span = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
    return { before: span(start, first), after: span(last, end) };
  });

  /** The place of each row drawn, by its key as text. */
  private readonly shown = computed(
    () => {
      const list = this.list();
      const places = new Map<string, number>();
      if (this.printing()) {
        list.each((row, at) => places.set(list.keyOf(row), at));
        return places;
      }
      const { first, last, held } = this.window();
      const put = (at: number): void => {
        const row = list.at(at);
        if (row !== undefined) places.set(list.keyOf(row), at);
      };
      for (let at = first; at < last; at += 1) put(at);
      if (held) put(held.at);
      return places;
      // The same rows at the same places are one answer: what reads it is not told of a row put in place of another with its key.
    },
    { equal: samePlaces },
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Grouped rows are not the source's own: the table takes each one's place, and how many there are, from here.
    destroyRef.onDestroy(
      this.table.drawsWindow({
        count: () => (this.list().source ? null : this.list().count),
        indexOf: (key) => {
          const list = this.list();
          if (!list.source) return list.placeOf(key, String(key));
          // A row that is drawn has its place in the window: the source is not asked to find it among all its rows.
          const at = this.shown().get(String(key));
          return at === undefined ? null : list.from + at;
        },
      }),
    );
    effect(() => {
      const { start, end } = this.window();
      const given = this.nasVirtualRows();
      if (given instanceof NasTableSource) untracked(() => given.setVisibleRange(start, end - start));
    });
    // The spacers span the header's columns, counted after every render, since the page may show or hide one at any time.
    afterEveryRender(() => {
      const head = this.host.closest('table')?.tHead;
      const columns = [...(head?.rows[0]?.cells ?? [])].reduce((sum, cell) => sum + cell.colSpan, 0);
      this.columnsHeld.set(Math.max(1, columns));
    });
    // Each drawn row's height, from its top to the next row's top, so an open row below it counts in its height. Measured when
    // other rows are drawn, never for a row put in place of another with its key: that draws the same rows, and a row it makes
    // taller resizes the part, which the observer below hears.
    afterRenderEffect(() => {
      this.drawnKeys();
      this.drawn();
      this.placeHeld();
      this.measure();
    });
    afterNextRender(() => {
      const view = this.doc.defaultView;
      if (!view) return;
      const onScroll = (): void => this.read();
      const onKey = (event: KeyboardEvent): void => this.turned(event);
      // Heard on its way down, so a scroll of any scroller around the table counts: a scroll event does not bubble.
      view.addEventListener('scroll', onScroll, { capture: true, passive: true });
      view.addEventListener('resize', onScroll, { passive: true });
      view.addEventListener('keydown', onKey);
      const Observer = view.ResizeObserver;
      const observer = Observer ? new Observer(() => this.measure()) : null;
      observer?.observe(this.host);
      const print = view.matchMedia?.('print');
      // The browser lays the print out as soon as these handlers return, so the rows are drawn inside them.
      const draw = (printing: boolean): void => {
        if (printing === this.printing()) return;
        this.printing.set(printing);
        this.app.tick();
      };
      const onPrint = (): void => draw(!!print?.matches);
      const before = (): void => draw(true);
      print?.addEventListener?.('change', onPrint);
      view.addEventListener('beforeprint', before);
      view.addEventListener('afterprint', onPrint);
      destroyRef.onDestroy(() => {
        view.removeEventListener('scroll', onScroll, { capture: true });
        view.removeEventListener('resize', onScroll);
        view.removeEventListener('keydown', onKey);
        observer?.disconnect();
        print?.removeEventListener?.('change', onPrint);
        view.removeEventListener('beforeprint', before);
        view.removeEventListener('afterprint', onPrint);
      });
      this.printing.set(!!print?.matches);
      this.room.set(this.tallest());
      this.read();
    });
  }

  // Found by doubling from a million pixels, as far as an element comes out as tall as it is told to be: a browser cuts a taller one
  // short, or lays it out with no height at all. A browser also holds a sticky element in place only so far down what it sticks in
  // (half as far, in one browser), and past that a table's header leaves the screen: the height is halved until one holds at its
  // end. Measured once for each document.
  /** The tallest this browser draws the rows with a sticky header kept in place, less a tenth; no limit where it cannot be measured. */
  private tallest(): number {
    const known = TALLEST.get(this.doc);
    if (known !== undefined) return known;
    const scroller = this.doc.createElement('div');
    const probe = this.doc.createElement('div');
    const stuck = this.doc.createElement('div');
    scroller.style.cssText = 'position:absolute;visibility:hidden;width:1px;height:100px;overflow:auto';
    stuck.style.cssText = 'position:sticky;top:0;height:1px';
    probe.appendChild(stuck);
    scroller.appendChild(probe);
    this.doc.body.appendChild(scroller);
    const holds = (height: number): boolean => {
      probe.style.height = `${height}px`;
      return Math.abs(probe.getBoundingClientRect().height - height) <= 1;
    };
    const sticks = (height: number): boolean => {
      probe.style.height = `${height}px`;
      scroller.scrollTop = height;
      return Math.abs(stuck.getBoundingClientRect().top - scroller.getBoundingClientRect().top) <= 1;
    };
    let height = 1_000_000;
    const measures = holds(height);
    while (measures && height < 2 ** 30 && holds(height * 2)) height *= 2;
    while (measures && height > 1_000_000 && !sticks(height)) height /= 2;
    scroller.remove();
    const tallest = measures ? Math.floor(height * 0.9) : Infinity;
    TALLEST.set(this.doc, tallest);
    return tallest;
  }

  /** Whether the rows scroll in their own area: one taller than the window scrolls nothing itself, and the page scrolls them. */
  private ownArea(view: Window): DOMRect | null {
    const area = this.area?.element.getBoundingClientRect();
    return area !== undefined && area.height <= view.innerHeight ? area : null;
  }

  /** Where the screen is over the rows: how far its top is below the first row's top, and how tall it is. */
  private read(): void {
    const view = this.doc.defaultView;
    if (!view) return;
    const own = this.ownArea(view);
    const height = own ? own.height : view.innerHeight;
    const top = (own ? own.top : 0) - this.host.getBoundingClientRect().top;
    const now = this.view();
    if (Math.abs(now.top - top) > 0.5 || now.height !== height) this.view.set({ top, height });
  }

  // In a list drawn squeezed, the browser's own turn of a screen would pass over several screens of rows: the scroll is moved by the
  // share of a screen that shows the next one.
  /** A key that turns a screen of rows, in a list drawn squeezed: turned by most of a screen of the list. */
  private turned(event: KeyboardEvent): void {
    const { squeeze } = this.window();
    if (squeeze === 1 || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const space = event.key === ' ';
    const way = event.key === 'PageDown' || (space && !event.shiftKey) ? 1 : event.key === 'PageUp' || space ? -1 : 0;
    const view = this.doc.defaultView;
    const target = event.target as Element | null;
    if (way === 0 || !view || !target) return;
    const area = this.ownArea(view) ? this.area!.element : null;
    const scroller = area ?? this.doc.scrollingElement;
    const root = target === this.doc.body || target === this.doc.documentElement;
    // The key is the scroller's own when it is pressed on it, on a row inside it, or on nothing in particular.
    const within = area ? area.contains(target) : root || this.host.contains(target);
    if (!scroller || !within || target.matches?.(TAKES_KEYS) || (space && target !== area && !root)) return;
    event.preventDefault();
    // A screen of rows is what the header leaves of the screen, and a turn shows the last rows of it again.
    const head = this.host.closest('table')?.tHead?.getBoundingClientRect().height ?? 0;
    scroller.scrollBy({ top: (way * Math.max(0, this.view().height - head) * 0.875) / squeeze });
  }

  /** Focus came into a row: that row, or the one it is drawn under, stays drawn while focus is in it. */
  protected entered(event: FocusEvent): void {
    const target = event.target as Node;
    const own = this.ownRows().filter(({ element }) => element.contains(target) || element.compareDocumentPosition(target) === FOLLOWS);
    const key = own.at(-1)?.nasTableRow();
    this.focused.set(own.length > 0 ? { key, text: String(key) } : null);
  }

  /** Focus left the rows. As a person turns to another window it does not: the browser gives it back when they return. */
  protected left(event: FocusEvent): void {
    if (!this.host.contains(event.relatedTarget as Node | null) && !this.holdsFocus()) this.focused.set(null);
  }

  private holdsFocus(): boolean {
    return this.host.contains((this.host.getRootNode() as Document | ShadowRoot).activeElement);
  }

  /** The rows drawn that are the list's own, the first with each key; the others stand under one of them (its children, its details). */
  private ownRows(): readonly NasTableRow[] {
    const places = this.shown();
    const own = new Map<string, NasTableRow>();
    for (const row of this.drawn()) {
      const key = String(row.nasTableRow());
      if (places.has(key) && !own.has(key)) own.set(key, row);
    }
    return [...own.values()];
  }

  /** Whether a row of this body is the part's own: a spacer, or a row that stands for one not on hand. */
  private isOwn(row: Element | null): boolean {
    const part = row?.getAttribute('data-part');
    return part === 'virtual-spacer' || part === 'virtual-placeholder';
  }

  /** Moves the held row, and what is drawn under it, to its own place in the list. */
  private placeHeld(): void {
    const { held } = this.window();
    // A row that went from the list with focus in it may have said nothing.
    if (this.focused() !== null && !this.holdsFocus()) this.focused.set(null);
    const own = this.ownRows();
    const places = this.shown();
    const row = held ? own.find((each) => places.get(String(each.nasTableRow())) === held.at)?.element : undefined;
    const rows: HTMLElement[] = [];
    for (let at: Element | null = row ?? null; at && !this.isOwn(at); at = at.nextElementSibling) {
      if (at !== row && own.some(({ element }) => element === at)) break;
      rows.push(at as HTMLElement);
    }
    for (const was of this.moved.rows) if (!rows.includes(was)) was.style.transform = '';
    for (const now of rows) now.style.transform = `translateY(${held!.shift}px)`;
    this.moved = { rows, shift: held?.shift ?? 0 };
  }

  private measure(): void {
    const rows = this.ownRows();
    if (rows.length === 0) return;
    if (isDevMode()) {
      const list = this.list();
      const ofList = new Set(
        this.drawn()
          .map((row) => row.nasTableRow())
          .filter((key) => list.has(key))
          .map(String),
      );
      if (ofList.size > this.rows().length)
        throw new Error(
          'nasVirtualRows: the page draws more of the list than its window. Draw `shown.rows()`, and for a tree `tree.rowsOf(shown.rows())`.',
        );
    }
    // The first of the part's own rows after the page's: a row that waits for its own, or the spacer.
    let foot = this.host.lastElementChild;
    while (foot?.previousElementSibling && this.isOwn(foot.previousElementSibling)) foot = foot.previousElementSibling;
    // Where each row stands in the page, the held one before it is moved.
    const topOf = (row: HTMLElement): number => row.getBoundingClientRect().top - (this.moved.rows.includes(row) ? this.moved.shift : 0);
    const tops = rows.map((row) => topOf(row.element));
    const end = foot ? foot.getBoundingClientRect().top : tops[tops.length - 1]! + rows[rows.length - 1]!.element.offsetHeight;
    const index = untracked(this.index);
    const places = this.shown();
    const middle = this.middle();
    let changed = false;
    rows.forEach((row, i) => {
      const height = (i + 1 < tops.length ? tops[i + 1]! : end) - tops[i]!;
      if (height <= 0) return;
      const key = String(row.nasTableRow());
      const at = places.get(key);
      const known = Math.abs((this.heights.get(key) ?? -1) - height) <= 0.5;
      // A height known by its key may still be missing at the row's place, in a list put in another order since.
      if (known && (at === undefined || Math.abs(index.measured(at) - height) <= 0.5)) return;
      if (at !== undefined) index.put(at, height);
      changed = true;
      if (known) return;
      this.heights.set(key, height);
      // One more row of the middle height leaves the middle where it is.
      if (middle === null || Math.abs(middle - height) > 0.5) this.unsettled = true;
    });
    if (changed) this.measured.update((n) => n + 1);
    // Rows above the window that count as the usual height would move everything on the screen with it: it stays while there are any.
    if (this.unsettled && (middle === null || !this.window().guessed)) {
      const sorted = [...this.heights.values()].sort((a, b) => a - b);
      this.middle.set(sorted[Math.floor(sorted.length / 2)]!);
      this.unsettled = false;
    }
    this.read();
  }
}

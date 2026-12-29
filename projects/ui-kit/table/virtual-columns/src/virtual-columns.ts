import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  DestroyRef,
  Directive,
  ElementRef,
  Injectable,
  afterEveryRender,
  afterNextRender,
  computed,
  inject,
  input,
  isDevMode,
  signal,
  type Signal,
} from '@angular/core';

/** A column as the window reads it: its key, and its width in pixels. */
interface Column {
  readonly key: string;
  readonly width: number;
}

/** The columns a window draws, and the width the columns before and after them stand for. */
interface Drawn {
  readonly start: number;
  readonly end: number;
  readonly before: number;
  readonly after: number;
  /** The column that holds focus outside the window: its place, and how far it is moved from beside the window to where it belongs. */
  readonly held: { readonly at: number; readonly shift: number } | null;
}

/** A row's two gaps, and the cells the page writes before the first and after the second. */
interface Parts {
  readonly before: HTMLTableCellElement | null;
  readonly after: HTMLTableCellElement | null;
  readonly lead: readonly HTMLTableCellElement[];
  readonly trail: readonly HTMLTableCellElement[];
}

const NO_PARTS: Parts = { before: null, after: null, lead: [], trail: [] };

/** How wide the screen counts as before it is measured, as on a server, in pixels. */
const UNMEASURED_SCREEN_PX = 1280;

const NEEDS_GAPS =
  'nasVirtualColumns: write `<th nasColumnGap="before"></th>` before the loop of `columns()` and `<th nasColumnGap="after"></th>` ' +
  'after it in the first header row, and the same two cells as `<td>` in every row that loops them.';

const sameDrawn = (a: Drawn, b: Drawn): boolean =>
  a.start === b.start &&
  a.end === b.end &&
  a.before === b.before &&
  a.after === b.after &&
  a.held?.at === b.held?.at &&
  a.held?.shift === b.held?.shift;

const sameCells = (a: readonly Element[], b: readonly Element[]): boolean => a.length === b.length && a.every((cell, at) => cell === b[at]);

const sameParts = (a: Parts, b: Parts): boolean =>
  a.before === b.before && a.after === b.after && sameCells(a.lead, b.lead) && sameCells(a.trail, b.trail);

const spanOf = (cells: readonly HTMLTableCellElement[]): number => cells.reduce((sum, cell) => sum + cell.colSpan, 0);

/**
 * What the three directives of a table with virtual columns hold between them: the page's columns, the screen over them, the window
 * that follows from both, and the cells the page writes outside the window. The table's directive provides one, so each cell finds
 * its own table's.
 */
@Injectable()
class WindowedColumns {
  private readonly doc = inject(DOCUMENT);
  private readonly app = inject(ApplicationRef);
  private readonly host = inject<ElementRef<HTMLTableElement>>(ElementRef).nativeElement;

  // The table directive's two inputs, handed over as it is made, before anything reads them.
  private given: { readonly columns: () => readonly Column[]; readonly overscan: () => number } = { columns: () => [], overscan: () => 0 };

  /** What the screen shows of the columns: from where to where, in pixels from the first column's start edge. */
  private readonly view = signal({ from: 0, to: UNMEASURED_SCREEN_PX });
  private readonly rtl = signal(false);
  private readonly printing = signal(false);
  /** The column that holds focus, by its key, and the element in it that does. */
  private readonly focused = signal<string | null>(null);
  private kept: HTMLElement | null = null;
  /** How many columns the page writes before the first gap, and after the second. */
  private readonly outside = signal({ lead: 0, trail: 0 });
  private readonly gaps = new WeakMap<Element, NasColumnGap>();
  private readonly cells = new WeakMap<Element, NasVirtualColumn>();
  /** The first header row's gaps and the cells outside them, as the last render left them. */
  private head = NO_PARTS;
  /** How many columns the last render drew, as its header's gaps were told, and the list it drew them from. */
  private rendered = 0;
  private last: readonly Column[] | null = null;
  private observer: ResizeObserver | null = null;
  private watched = new Set<Element>();

  /** Where each column starts, each key's place, and the width of them all. */
  private readonly layout = computed(() => {
    const starts: number[] = [];
    const places = new Map<string, number>();
    let width = 0;
    this.given.columns().forEach((column, at) => {
      starts.push(width);
      places.set(column.key, at);
      width += column.width;
    });
    return { starts, places, width };
  });

  /** The width of every column of the list together. */
  readonly width = computed(() => this.layout().width);

  /** How many columns the table has: every column of the list, and those the page writes outside the window. */
  readonly count = computed(() => this.outside().lead + this.given.columns().length + this.outside().trail);

  /** The window last worked out, and the columns, the overscan and the width of screen it was worked out of. */
  private windowWas: {
    readonly layout: unknown;
    readonly slack: number;
    readonly wide: number;
    readonly start: number;
    readonly end: number;
  } | null = null;

  // A scroll that stays well inside the window's columns changes nothing: the page draws no cell, and the browser lays nothing out.
  // Once the screen comes within half the overscan of the window's end, the next window is drawn further that way (one and a half
  // times the overscan ahead of the screen, half of it behind), so a steady scroll draws columns once in several frames, and never
  // more of them at a time. A jump, a change of the columns and a screen of another width are worked out afresh, with the overscan
  // on either side.
  /** The columns that are drawn, and the width before and after them. */
  private readonly drawn = computed<Drawn>(
    () => {
      const columns = this.given.columns();
      const layout = this.layout();
      const { starts, places, width } = layout;
      if (this.printing()) {
        this.windowWas = null;
        return { start: 0, end: columns.length, before: 0, after: 0, held: null };
      }
      const { from, to } = this.view();
      const slack = this.given.overscan();
      const keep = slack / 2;
      const edge = (at: number): number => (at < columns.length ? starts[at]! : width);
      const was = this.windowWas;
      const still = was !== null && was.layout === layout && was.slack === slack && Math.abs(was.wide - (to - from)) < 1;
      const head = still ? edge(was.start) : 0;
      const tail = still ? edge(was.end) : 0;
      const forth = still && tail < to + keep && was.end < columns.length;
      const back = still && head > from - keep && was.start > 0;
      let start = still ? was.start : 0;
      let end = still ? was.end : 0;
      if (!still || forth || back) {
        // A screen that still shows columns of the window before has scrolled, and the way it went gets most of the overscan.
        const one = still && forth !== back && to > head && from < tail;
        const behind = one ? (back ? 2 * slack - keep : keep) : slack;
        const ahead = one ? (forth ? 2 * slack - keep : keep) : slack;
        start = 0;
        while (start < columns.length && starts[start]! + columns[start]!.width <= from - behind) start += 1;
        end = start;
        while (end < columns.length && starts[end]! < to + ahead) end += 1;
        this.windowWas = { layout, slack, wide: to - from, start, end };
      }
      const before = start < columns.length ? starts[start]! : width;
      const after = end < columns.length ? width - starts[end]! : 0;
      const focused = this.focused();
      const at = focused === null ? -1 : (places.get(focused) ?? -1);
      if (at < 0 || (at >= start && at < end)) return { start, end, before, after, held: null };
      // Drawn beside the window, where it takes its width from a gap, and moved from there to its own place.
      const wide = columns[at]!.width;
      return at < start
        ? { start, end, before: before - wide, after, held: { at, shift: starts[at]! - (before - wide) } }
        : { start, end, before, after: after - wide, held: { at, shift: starts[at]! - (width - after) } };
    },
    { equal: sameDrawn },
  );

  /** The columns to draw, in the order they are drawn. */
  readonly shown = computed<readonly Column[]>(() => {
    const { start, end, held } = this.drawn();
    const columns = this.given.columns();
    const shown = columns.slice(start, end);
    if (!held) return shown;
    return held.at < start ? [columns[held.at]!, ...shown] : [...shown, columns[held.at]!];
  });

  /** The column drawn outside the window, and the transform that puts each of its cells in its own place. */
  readonly moved = computed(() => {
    const { held } = this.drawn();
    if (!held) return null;
    return { key: this.given.columns()[held.at]!.key, transform: `translateX(${this.rtl() ? -held.shift : held.shift}px)` };
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterEveryRender(() => this.scan());
    afterNextRender(() => {
      const view = this.doc.defaultView;
      if (!view) return;
      const read = (): void => this.read();
      // Heard on its way down, so a scroll of any scroller around the table counts: a scroll event does not bubble.
      view.addEventListener('scroll', read, { capture: true, passive: true });
      view.addEventListener('resize', read, { passive: true });
      const Observer = view.ResizeObserver;
      this.observer = Observer ? new Observer(read) : null;
      const print = view.matchMedia?.('print');
      // The browser lays the print out as soon as these handlers return, so the columns are drawn inside them.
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
        view.removeEventListener('scroll', read, { capture: true });
        view.removeEventListener('resize', read);
        this.observer?.disconnect();
        print?.removeEventListener?.('change', onPrint);
        view.removeEventListener('beforeprint', before);
        view.removeEventListener('afterprint', onPrint);
      });
      this.printing.set(!!print?.matches);
      this.read();
    });
  }

  /** Takes the table directive's inputs: the columns, and how far past the screen they are drawn. */
  bind(columns: () => readonly Column[], overscan: () => number): void {
    this.given = { columns, overscan };
  }

  /** A gap cell says it is one. */
  holdGap(cell: Element, gap: NasColumnGap): void {
    this.gaps.set(cell, gap);
  }

  /** A cell of a windowed column says it is one. */
  holdCell(cell: Element, column: NasVirtualColumn): void {
    this.cells.set(cell, column);
  }

  /** The width a gap stands for, in pixels. A header's gap asks as it is drawn, which says what window that render drew. */
  gap(side: 'before' | 'after'): number {
    const drawn = this.drawn();
    this.rendered = drawn.end - drawn.start + (drawn.held ? 1 : 0);
    return drawn[side];
  }

  /** A column's place among all the columns of the table, counted from one. */
  indexOf(key: string): number | null {
    const at = this.layout().places.get(key);
    return at === undefined ? null : this.outside().lead + at + 1;
  }

  /** Focus came into a cell: its column stays drawn while focus is in it. */
  entered(event: FocusEvent): void {
    let key: string | null = null;
    for (let at = event.target as Element | null; at && at !== this.host && key === null; at = at.parentElement) {
      key = this.cells.get(at)?.nasVirtualColumn().key ?? null;
    }
    this.kept = key === null ? null : (event.target as HTMLElement);
    this.focused.set(key);
  }

  /**
   * Focus left a cell. Whether it left the table is read after the render this starts (`keepFocus`), never here: a render that
   * moves the cell takes focus out of it for a moment, and some browsers say so as it happens.
   */
  left(): void {
    // The listener itself starts the render.
  }

  private holdsFocus(): boolean {
    return this.host.contains((this.host.getRootNode() as Document | ShadowRoot).activeElement);
  }

  /**
   * After a render: the held column is let go once focus has left the table. As a person turns to another window it has not: the
   * browser gives it back when they return. A render that drew other columns may have moved the cell among its siblings, which
   * takes focus out of it though nobody left: focus goes back into it, unless something else has taken focus meanwhile.
   */
  private keepFocus(): void {
    const list = this.shown();
    const redrawn = list !== this.last;
    this.last = list;
    if (this.focused() === null || this.holdsFocus()) return;
    const active = (this.host.getRootNode() as Document | ShadowRoot).activeElement;
    const taken = active !== null && active !== this.doc.body;
    if (redrawn && !taken && this.kept !== null && this.host.contains(this.kept)) {
      this.kept.focus({ preventScroll: true });
      return;
    }
    this.kept = null;
    this.focused.set(null);
  }

  private sideOf(cell: Element): 'before' | 'after' | null {
    return this.gaps.get(cell)?.nasColumnGap() ?? null;
  }

  /** A row's gaps and the cells outside them, or null for a row with no gap (a message across the table, a spacer). */
  private partsOf(row: HTMLTableRowElement): Parts | null {
    const lead: HTMLTableCellElement[] = [];
    let before: HTMLTableCellElement | null = null;
    for (let cell = row.firstElementChild; cell && !before; cell = cell.nextElementSibling) {
      if (this.sideOf(cell) === 'before') before = cell as HTMLTableCellElement;
      else lead.push(cell as HTMLTableCellElement);
    }
    if (!before) {
      if (isDevMode() && lead.some((cell) => this.cells.has(cell))) throw new Error(NEEDS_GAPS);
      return null;
    }
    const trail: HTMLTableCellElement[] = [];
    let after: HTMLTableCellElement | null = null;
    for (let cell = row.lastElementChild; cell && cell !== before && !after; cell = cell.previousElementSibling) {
      if (this.sideOf(cell) === 'after') after = cell as HTMLTableCellElement;
      else trail.unshift(cell as HTMLTableCellElement);
    }
    return { before, after, lead, trail: after ? trail : [] };
  }

  /**
   * Reads the rows as the page drew them. The first header row's gaps and the cells outside them are what the screen is measured
   * against, and in every row each cell outside the gaps is given its place among all the columns. Read after every render, since
   * the page may show or hide a column, or draw other rows, at any time.
   */
  private scan(): void {
    const rows = this.host.rows;
    const first = this.host.tHead?.rows[0] ?? null;
    let head = NO_PARTS;
    const gapped: Parts[] = [];
    for (let at = 0; at < rows.length; at += 1) {
      const parts = this.partsOf(rows[at]!);
      if (!parts) continue;
      gapped.push(parts);
      if (rows[at] === first) head = parts;
    }
    if (isDevMode()) this.check(head, gapped);
    const lead = spanOf(head.lead);
    const trail = spanOf(head.trail);
    const afterAll = lead + this.given.columns().length + 1;
    const place = (cell: HTMLTableCellElement, index: number): number => {
      const value = String(index);
      if (cell.getAttribute('aria-colindex') !== value) cell.setAttribute('aria-colindex', value);
      return index + cell.colSpan;
    };
    for (const parts of gapped) {
      let index = 1;
      for (const cell of parts.lead) index = place(cell, index);
      index = afterAll;
      for (const cell of parts.trail) index = place(cell, index);
    }
    const outside = this.outside();
    if (outside.lead !== lead || outside.trail !== trail) this.outside.set({ lead, trail });
    this.keepFocus();
    const changed = !sameParts(this.head, head);
    this.head = head;
    if (changed) this.read();
  }

  /** In development, a table whose rows the window cannot draw right is refused, naming what to write. */
  private check(head: Parts, gapped: readonly Parts[]): void {
    // The first header row gives every column its width: its gaps are header cells.
    if (gapped.length > 0 && !(head.before?.localName === 'th' && head.after?.localName === 'th')) throw new Error(NEEDS_GAPS);
    const shown = this.rendered;
    for (const { before, after } of gapped) {
      if (!after) throw new Error(NEEDS_GAPS);
      let between = 0;
      for (let cell = before!.nextElementSibling; cell && cell !== after; cell = cell.nextElementSibling) between += 1;
      if (between !== shown)
        throw new Error(
          `nasVirtualColumns: a row draws ${between} cells between its gaps, and the window holds ${shown} columns. ` +
            'Loop `columns()` (`#cols="nasVirtualColumns"`) in the header row and in every row, with one cell for each.',
        );
    }
  }

  /**
   * The boxes that cut the table off sideways: each element around it that scrolls or clips across. One that is laid out apart from
   * the page (a dialog, a popover) ends the list, since what is around it does not cut it.
   */
  private clips(view: Window): Element[] {
    const found: Element[] = [];
    for (let at = this.host.parentElement; at && at !== this.doc.body && at !== this.doc.documentElement; at = at.parentElement) {
      const style = view.getComputedStyle(at);
      // An inline box and a box with no box of its own cut nothing, whatever their overflow says.
      const cuts = style.overflowX !== '' && style.overflowX !== 'visible' && style.display !== 'inline' && style.display !== 'contents';
      if (cuts) found.push(at);
      if (style.position === 'fixed' || style.position === 'absolute') break;
    }
    return found;
  }

  /**
   * Where the screen is over the columns: how far past the first column's start edge it begins to show them, and how far past it
   * ends. The screen is the window, cut by every scroller or clipping box around the table, less what the cells outside the
   * window cover of it: a pinned column stays on the screen, and one that is not pinned scrolls away with the rest.
   */
  private read(): void {
    const view = this.doc.defaultView;
    if (!view) return;
    const rtl = view.getComputedStyle(this.host).direction === 'rtl';
    const clips = this.clips(view);
    let low = 0;
    let high = view.innerWidth;
    for (const clip of clips) {
      const box = clip.getBoundingClientRect();
      low = Math.max(low, box.left);
      high = Math.min(high, box.right);
    }
    const { before, lead, trail } = this.head;
    const first = (before ?? this.host).getBoundingClientRect();
    const origin = rtl ? first.right : first.left;
    /** How far a place on the screen is past the first column's start edge. */
    const along = (x: number): number => (rtl ? origin - x : x - origin);
    let from = along(rtl ? high : low);
    let to = along(rtl ? low : high);
    for (const cell of lead) {
      const box = cell.getBoundingClientRect();
      from = Math.max(from, along(rtl ? box.left : box.right));
    }
    for (const cell of trail) {
      const box = cell.getBoundingClientRect();
      to = Math.min(to, along(rtl ? box.right : box.left));
    }
    const now = this.view();
    if (Math.abs(now.from - from) > 0.5 || Math.abs(now.to - to) > 0.5) this.view.set({ from, to });
    this.rtl.set(rtl);
    this.watch([this.host, ...clips, ...lead, ...trail]);
  }

  /** Watches the size of what the screen is measured against: a scroller made wider or a pinned column resized moves no scroll. */
  private watch(elements: readonly Element[]): void {
    if (!this.observer) return;
    const next = new Set(elements);
    for (const was of this.watched) if (!next.has(was)) this.observer.unobserve(was);
    for (const now of next) if (!this.watched.has(now)) this.observer.observe(now);
    this.watched = next;
  }
}

/** The table's columns a cell is in, or an error that says what the cell's table lacks. */
function injectColumns(part: string): WindowedColumns {
  const columns = inject(WindowedColumns, { optional: true });
  if (!columns) throw new Error(`${part}: the table of this cell has no \`[nasVirtualColumns]\`, which gives it its columns.`);
  return columns;
}

/**
 * Only draws the columns on screen, so wide tables stay fast.
 *
 * Give the table its columns, each with a `key` and a `width` in pixels, as `columnsOf` returns them. Loop over `columns()`
 * (`#cols="nasVirtualColumns"`) in the header row and in every row, with a `nasColumnGap` cell before the loop and one after it,
 * and add `[nasVirtualColumn]` to each cell of the loop. The table keeps its full width, so it scrolls as far as it does with every
 * column drawn. Cells before the first gap and after the second are always drawn (a pinned column, a checkbox): give each of their
 * header cells a width, such as `w-40`. The window follows whatever scrolls the table sideways: its scroll area, a scroller of the
 * page's own, or the page. The column that holds focus stays drawn, in its own place, wherever the table is scrolled to. In print
 * every column is drawn. It needs no table source, and works together with virtual rows.
 */
@Directive({
  selector: 'table[nasVirtualColumns]',
  exportAs: 'nasVirtualColumns',
  providers: [WindowedColumns],
  host: {
    class: 'table-fixed',
    // A fixed table is never narrower than its columns: with the cells the page writes outside the window, which have their own
    // widths, it is exactly as wide as them all, with nothing measured.
    '[style.width.px]': 'windowed.width()',
    '[attr.aria-colcount]': 'windowed.count()',
    '(focusin)': 'windowed.entered($event)',
    '(focusout)': 'windowed.left()',
  },
})
export class NasVirtualColumns<C extends { readonly key: string; readonly width: number }> {
  /** The columns, each with its `key` and its `width` in pixels. */
  readonly nasVirtualColumns = input.required<readonly C[]>();
  /** How far past each side of the screen columns are drawn, in pixels. @default 200 */
  readonly nasVirtualColumnsOverscan = input(200);

  protected readonly windowed = inject(WindowedColumns);

  /** The visible columns, to loop over with `@for` in the header row and in every row. */
  readonly columns = this.windowed.shown as Signal<readonly C[]>;

  constructor() {
    this.windowed.bind(this.nasVirtualColumns, this.nasVirtualColumnsOverscan);
  }
}

/**
 * The space for the columns that aren't drawn.
 *
 * Write one before the loop of `columns()` and one after it, in the header row and in every row. It stays empty, and screen readers
 * skip it.
 */
@Directive({
  selector: 'th[nasColumnGap], td[nasColumnGap]',
  host: { 'data-part': 'column-gap', 'aria-hidden': 'true', class: '!p-0', '[style.width.px]': 'width()' },
})
export class NasColumnGap {
  /** The side of the loop the gap is on: `before` or `after`. */
  readonly nasColumnGap = input.required<'before' | 'after'>();

  private readonly windowed = injectColumns('nasColumnGap');
  private readonly cell = inject<ElementRef<HTMLTableCellElement>>(ElementRef).nativeElement;

  constructor() {
    this.windowed.holdGap(this.cell, this);
  }

  /** A fixed table takes each column's width from its first row: the header's gaps are as wide as the columns they stand for. */
  protected width(): number | null {
    return this.cell.localName === 'th' ? this.windowed.gap(this.nasColumnGap()) : null;
  }
}

/**
 * A cell of a virtual column, in the header row and in every row.
 *
 * It tells screen readers the column's position among all the columns, and gives a header cell the column's width.
 */
@Directive({
  selector: 'th[nasVirtualColumn], td[nasVirtualColumn]',
  host: { '[attr.aria-colindex]': 'index()', '[style.width.px]': 'width()', '[style.transform]': 'moved()' },
})
export class NasVirtualColumn {
  /** The column, one of `columns()`. */
  readonly nasVirtualColumn = input.required<{ readonly key: string; readonly width: number }>();

  private readonly windowed = injectColumns('nasVirtualColumn');
  private readonly cell = inject<ElementRef<HTMLTableCellElement>>(ElementRef).nativeElement;

  constructor() {
    this.windowed.holdCell(this.cell, this);
  }

  protected index(): number | null {
    return this.windowed.indexOf(this.nasVirtualColumn().key);
  }

  // Written only when the column's width changes: a width the user is dragging with `nasColumnResize` stays as the drag leaves it,
  // until the page takes the new width from `resized` into its columns.
  protected width(): number | null {
    return this.cell.localName === 'th' ? this.nasVirtualColumn().width : null;
  }

  /** The column that holds focus outside the window is drawn beside the window, and moved from there to its own place. */
  protected moved(): string | null {
    const moved = this.windowed.moved();
    return moved !== null && moved.key === this.nasVirtualColumn().key ? moved.transform : null;
  }
}

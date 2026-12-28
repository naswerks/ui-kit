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
} from '@angular/core';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable, type NasTableSource } from '@naswerks/ui-kit/table/source';

/** The rows a window draws, and the height the rows above and below it stand for. */
interface Window {
  readonly start: number;
  readonly end: number;
  readonly before: number;
  readonly after: number;
  /** Whether a row above the window was never measured, and so stands there by the usual height. */
  readonly guessed: boolean;
  /** The row that holds focus outside the window: its place, and how far it is moved from beside the window to where it belongs. */
  readonly held: { readonly at: number; readonly shift: number } | null;
}

/** `compareDocumentPosition`'s answer for a node that comes after, and not inside. */
const FOLLOWS = 4;

/**
 * Only draws the rows on screen, so long tables stay fast.
 *
 * Each row is measured as it draws, by
 * its key, so rows of different heights (a wrapped line, an open row) never make the window jump; a row not yet drawn counts as the
 * middle one of those measured, a height that stays as it is while such rows stand above the window. What the page draws under a row (its open details, its children) counts in that row's height. The row that
 * holds focus stays drawn, in its own place, wherever the list is scrolled to: a person who edits a cell is never put out of it. The window follows whatever scrolls the table: its scroll area, a scroller of the page's own, or the page.
 * The page binds the table's source again, `[nasVirtualRows]="source"`, and its `@for` reads `rows()` (`#shown="nasVirtualRows"`). In
 * print every row is drawn.
 */
@Component({
  selector: 'tbody[nasVirtualRows]',
  exportAs: 'nasVirtualRows',
  templateUrl: './virtual-rows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-part': 'virtual-rows', '(focusin)': 'entered($event)', '(focusout)': 'left($event)' },
})
export class NasVirtualRows<Row = unknown, K = unknown, F = unknown> {
  /** The table source. */
  readonly nasVirtualRows = input.required<NasTableSource<Row, K, F>>();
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
  /** Each measured row's height, by its key as text. */
  private readonly heights = signal<ReadonlyMap<string, number>>(new Map());
  /** The row that holds focus, by its key as text. */
  private readonly focused = signal<string | null>(null);
  /** The table rows moved to the held row's place, and by how much. */
  private moved: { readonly rows: readonly HTMLElement[]; readonly shift: number } = { rows: [], shift: 0 };
  private readonly view = signal({ top: 0, height: 900 });
  private readonly printing = signal(false);
  private readonly columnsHeld = signal(1);

  protected readonly columns = this.columnsHeld.asReadonly();
  private readonly source = computed(() => this.nasVirtualRows());
  /** Each row's place in the list, by its key as text. */
  private readonly places = computed(
    () =>
      new Map(
        this.source()
          .rows()
          .map((row, at) => [String(this.source().keyFor(row)), at] as const),
      ),
  );
  /** The height a row not measured yet counts as, once some are: the middle one of theirs, which one tall row does not move. */
  private readonly middle = signal<number | null>(null);
  private readonly usual = computed(() => this.middle() ?? this.estimate());

  /** The rows that are drawn, and the space above and below them. */
  readonly window = computed<Window>(() => {
    const source = this.source();
    const rows = source.rows();
    if (this.printing()) return { start: 0, end: rows.length, before: 0, after: 0, guessed: false, held: null };
    const heights = this.heights();
    const usual = this.usual();
    const measured = (at: number): number | undefined => heights.get(String(source.keyFor(rows[at]!)));
    const heightOf = (at: number): number => measured(at) ?? usual;
    const { top, height } = this.view();
    const slack = this.overscan() * usual;
    const focused = this.focused();
    const held = focused === null ? -1 : (this.places().get(focused) ?? -1);
    let at = 0;
    let offset = 0;
    let heldTop = 0;
    const step = (): void => {
      if (at === held) heldTop = offset;
      offset += heightOf(at);
      at += 1;
    };
    let guessed = false;
    while (at < rows.length && offset + heightOf(at) <= top - slack) {
      guessed ||= measured(at) === undefined;
      step();
    }
    const start = at;
    const before = offset;
    while (at < rows.length && offset < top + height + slack) step();
    const end = at;
    const foot = offset;
    while (at < rows.length) step();
    const after = offset - foot;
    if (held < 0 || (held >= start && held < end)) return { start, end, before, after, guessed, held: null };
    // Drawn beside the window, at whose edge it takes its height from a spacer, and moved from there to its own place.
    const tall = heightOf(held);
    return held < start
      ? { start, end, before: before - tall, after, guessed, held: { at: held, shift: heldTop - (before - tall) } }
      : { start, end, before, after: after - tall, guessed, held: { at: held, shift: heldTop - foot } };
  });

  /** The visible rows, to loop over with `@for`. */
  readonly rows = computed(() => {
    const { start, end, held } = this.window();
    const rows = this.source().rows();
    const shown = rows.slice(start, end);
    if (!held) return shown;
    return held.at < start ? [rows[held.at]!, ...shown] : [...shown, rows[held.at]!];
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(this.table.drawsWindow());
    effect(() => {
      const { start, end } = this.window();
      untracked(() => this.source().setVisibleRange(start, end - start));
    });
    // The spacers span the header's columns, counted after every render, since the page may show or hide one at any time.
    afterEveryRender(() => {
      const head = this.host.closest('table')?.tHead;
      const columns = [...(head?.rows[0]?.cells ?? [])].reduce((sum, cell) => sum + cell.colSpan, 0);
      this.columnsHeld.set(Math.max(1, columns));
    });
    // Each drawn row's height, from its top to the next row's top, so an open row below it counts in its height.
    afterRenderEffect(() => {
      this.rows();
      this.drawn();
      this.placeHeld();
      this.measure();
    });
    afterNextRender(() => {
      const view = this.doc.defaultView;
      if (!view) return;
      const onScroll = (): void => this.read();
      // Heard on its way down, so a scroll of any scroller around the table counts: a scroll event does not bubble.
      view.addEventListener('scroll', onScroll, { capture: true, passive: true });
      view.addEventListener('resize', onScroll, { passive: true });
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
        observer?.disconnect();
        print?.removeEventListener?.('change', onPrint);
        view.removeEventListener('beforeprint', before);
        view.removeEventListener('afterprint', onPrint);
      });
      this.printing.set(!!print?.matches);
      this.read();
    });
  }

  /** Where the screen is over the rows: how far its top is below the first row's top, and how tall it is. */
  private read(): void {
    const view = this.doc.defaultView;
    if (!view) return;
    const area = this.area?.element.getBoundingClientRect();
    // A scroll area taller than the window scrolls nothing itself: the window is the screen then, as it is with no area.
    const own = area !== undefined && area.height <= view.innerHeight;
    const height = own ? area.height : view.innerHeight;
    const top = (own ? area.top : 0) - this.host.getBoundingClientRect().top;
    const now = this.view();
    if (Math.abs(now.top - top) > 0.5 || now.height !== height) this.view.set({ top, height });
  }

  /** Focus came into a row: that row, or the one it is drawn under, stays drawn while focus is in it. */
  protected entered(event: FocusEvent): void {
    const target = event.target as Node;
    const own = this.ownRows().filter(({ element }) => element.contains(target) || element.compareDocumentPosition(target) === FOLLOWS);
    this.focused.set(own.length > 0 ? String(own.at(-1)!.nasTableRow()) : null);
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
    const places = this.places();
    const own = new Map<string, NasTableRow>();
    for (const row of this.drawn()) {
      const key = String(row.nasTableRow());
      if (places.has(key) && !own.has(key)) own.set(key, row);
    }
    return [...own.values()];
  }

  /** Moves the held row, and what is drawn under it, to its own place in the list. */
  private placeHeld(): void {
    const { held } = this.window();
    // A row that went from the list with focus in it may have said nothing.
    if (this.focused() !== null && !this.holdsFocus()) this.focused.set(null);
    const own = this.ownRows();
    const row = held ? own.find((each) => this.places().get(String(each.nasTableRow())) === held.at)?.element : undefined;
    const rows: HTMLElement[] = [];
    for (let at: Element | null = row ?? null; at && at !== this.host.lastElementChild; at = at.nextElementSibling) {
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
    if (isDevMode() && rows.length > this.rows().length)
      throw new Error(
        'nasVirtualRows: the page draws more of the list than its window. Draw `shown.rows()`, and for a tree `tree.rowsOf(shown.rows())`.',
      );
    const spacer = this.host.lastElementChild as HTMLElement | null;
    // Where each row stands in the page, the held one before it is moved.
    const topOf = (row: HTMLElement): number => row.getBoundingClientRect().top - (this.moved.rows.includes(row) ? this.moved.shift : 0);
    const tops = rows.map((row) => topOf(row.element));
    const end = spacer ? spacer.getBoundingClientRect().top : tops[tops.length - 1]! + rows[rows.length - 1]!.element.offsetHeight;
    const next = new Map(this.heights());
    let changed = false;
    rows.forEach((row, i) => {
      const height = (i + 1 < tops.length ? tops[i + 1]! : end) - tops[i]!;
      if (height <= 0) return;
      const key = String(row.nasTableRow());
      if (Math.abs((next.get(key) ?? -1) - height) > 0.5) {
        next.set(key, height);
        changed = true;
      }
    });
    if (changed) this.heights.set(next);
    // Rows above the window that count as the usual height would move everything on the screen with it: it stays while there are any.
    if (next.size > 0 && (this.middle() === null || !this.window().guessed)) {
      const sorted = [...next.values()].sort((a, b) => a - b);
      this.middle.set(sorted[Math.floor(sorted.length / 2)]!);
    }
    this.read();
  }
}

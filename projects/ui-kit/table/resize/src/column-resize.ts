import { DestroyRef, Directive, ElementRef, Renderer2, afterEveryRender, afterNextRender, inject, input, output } from '@angular/core';
import { NAS_UI_KIT, ɵinjectMovesMenu as injectMovesMenu, ɵinjectWords as injectWords, type ɵMove as Move } from '@naswerks/ui-kit/core';

/** The handle's look: a thin bar along the header cell's end edge, shown on hover and on keyboard focus. */
const HANDLE_CLASS =
  'absolute inset-y-0 end-0 z-[1] w-2 cursor-col-resize touch-none select-none outline-none hover:bg-primary/30 focus-visible:bg-primary/50 print:hidden';

/** A cell's words as a screen reader has them: the text of its nodes, less what is hidden from one (a sort's arrow and place). */
function wordsIn(node: Node): string {
  if (node.nodeType === node.TEXT_NODE) return node.nodeValue ?? '';
  if ((node as Partial<Element>).getAttribute?.('aria-hidden') === 'true') return '';
  return [...node.childNodes].map(wordsIn).join('');
}

/** How far one arrow key moves the edge, in pixels. */
export const NAS_RESIZE_STEP_PX = 16;

/** How far a pointer may move between going down and coming up and still be a click, in pixels. */
const CLICK_SLOP_PX = 3;

/** How long after a click on the handle a second one still makes a double-click, in milliseconds. */
const DOUBLE_CLICK_MS = 500;

const HANDLE = '[data-part="column-resize-handle"]';

// The column is measured in a copy of the table that holds this column alone: the table's own element with its classes, each
// section, each row and the row's one cell, laid out by its content. The copy stands where the table does, so the same styles
// reach it, hidden and out of the flow, and is gone before the browser paints.
/**
 * Returns the width a column needs to show its content on one line, in pixels: its header and the rows that are drawn now.
 *
 * Pass the column's header cell. A row with a cell that spans columns is left out. Returns `null` where nothing can be measured:
 * on a server, in a table that is not shown, or when the column has no cell.
 */
export function columnFitWidth(header: HTMLTableCellElement): number | null {
  const table = header.closest('table');
  if (!table || !header.ownerDocument.defaultView) return null;
  const at = header.cellIndex;
  const copy = table.cloneNode(false) as HTMLTableElement;
  copy.removeAttribute('id');
  copy.setAttribute('aria-hidden', 'true');
  copy.setAttribute('data-part', 'column-fit');
  copy.style.cssText +=
    ';position:absolute;inset-block-start:0;inset-inline-start:0;visibility:hidden;pointer-events:none;width:max-content;min-width:0;table-layout:auto';
  for (const section of [table.tHead, ...table.tBodies]) {
    if (!section) continue;
    const part = section.cloneNode(false) as HTMLTableSectionElement;
    for (const row of section.rows) {
      const cell = section === table.tHead ? (row === header.parentElement ? header : null) : row.cells[at];
      if (!cell || cell.colSpan > 1) continue;
      const one = cell.cloneNode(true) as HTMLTableCellElement;
      one.style.cssText += ';width:auto;min-width:0;max-width:none;position:static;white-space:nowrap';
      for (const handle of one.querySelectorAll(HANDLE)) handle.remove();
      // No id stands twice in the page, even for the moment the copy is in it.
      one.removeAttribute('id');
      for (const named of one.querySelectorAll('[id]')) named.removeAttribute('id');
      const line = row.cloneNode(false) as HTMLTableRowElement;
      line.removeAttribute('id');
      line.append(one);
      part.append(line);
    }
    part.removeAttribute('id');
    copy.append(part);
  }
  const first = copy.rows[0]?.cells[0];
  if (!first) return null;
  table.after(copy);
  const width = first.getBoundingClientRect().width;
  copy.remove();
  return width > 0 ? Math.ceil(width) : null;
}

/**
 * Lets users drag the edge of a column to change its width.
 *
 * The cell's width is set in pixels; `resized` says the new width so a page can keep it. A click on the handle, with no drag, or
 * Enter or Space on it, opens a menu: the column as wide as its content, then narrower or wider a step at a time, which stays open
 * for the next step. A double-click on the handle fits the column to its content too.
 *
 * With `nasColumnResizeFit`, or `fitColumns` in the application's `provideUiKit`, a column whose page gave it no width in its
 * `style` takes the width of its content once, when its rows first draw, and tells nobody: no person resized it.
 * There is no column menu and no reordering of columns. The handle is drawn in a browser; a page rendered on a server draws none.
 */
@Directive({ selector: 'th[nasColumnResize]', host: { 'data-resizable': '', class: 'relative' } })
export class NasColumnResize {
  /** The smallest width, in pixels. @default 48 */
  readonly nasColumnResizeMin = input(48);
  /** The largest width, in pixels. @default 960 */
  readonly nasColumnResizeMax = input(960);
  /** The name of the column, for screen readers. @default null */
  readonly nasColumnResizeLabel = input<string | null>(null);
  /**
   * Sizes the column to its content when its rows first draw, unless you gave the cell a width in its `style`. With `null`, the
   * application's `fitColumns` decides. @default null
   */
  readonly nasColumnResizeFit = input(null, { transform: fitOf });
  /** The new width, in pixels. */
  readonly resized = output<number>();

  private readonly cell = inject<ElementRef<HTMLTableCellElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly words = injectWords('table', {
    resize: (column) => `Resize ${column}`,
    narrower: 'Narrower',
    wider: 'Wider',
    fit: 'Fit to content',
  });
  private readonly fitColumns = inject(NAS_UI_KIT).behavior.fitColumns;
  /** The menu a click on the handle opens. */
  private readonly moves = injectMovesMenu();
  /** Whether the column still waits for its rows to draw before it takes the width of its content. */
  private waitsToFit = true;

  constructor() {
    const destroyRef = inject(DestroyRef);
    let handle: HTMLElement | null = null;
    // The handle's name and bounds, written after every render: the page may change the column's words or its limits at any time.
    const name = (): void => {
      const label = this.nasColumnResizeLabel() ?? wordsIn(this.cell).trim().replace(/\s+/g, ' ');
      handle?.setAttribute('aria-label', this.words.resize(label));
    };
    const bound = (): void => {
      handle?.setAttribute('aria-valuemin', String(this.nasColumnResizeMin()));
      handle?.setAttribute('aria-valuemax', String(this.nasColumnResizeMax()));
    };
    afterEveryRender(() => {
      name();
      bound();
      this.fitOnce();
    });
    afterNextRender(() => {
      const doc = this.cell.ownerDocument;
      const bar = this.renderer.createElement('span') as HTMLSpanElement;
      bar.className = HANDLE_CLASS;
      bar.setAttribute('role', 'separator');
      bar.setAttribute('aria-orientation', 'vertical');
      bar.setAttribute('tabindex', '0');
      bar.setAttribute('data-part', 'column-resize-handle');
      this.renderer.appendChild(this.cell, bar);
      handle = bar;
      name();
      // The width as it is, whoever changes it: a drag, an arrow, the page, or the window.
      const say = (): void => bar.setAttribute('aria-valuenow', String(Math.round(this.cell.offsetWidth)));
      say();
      bound();
      const Observer = this.cell.ownerDocument.defaultView?.ResizeObserver;
      const observer = Observer ? new Observer(say) : null;
      observer?.observe(this.cell);
      const rtl = (): boolean => this.cell.ownerDocument.defaultView?.getComputedStyle(this.cell).direction === 'rtl';
      let from: { x: number; width: number; pointer: number } | null = null;
      // The pointer that is down has moved the edge: the click that ends it opens no menu.
      let dragged = false;
      const down = (event: PointerEvent): void => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        from = { x: event.clientX, width: this.cell.offsetWidth, pointer: event.pointerId };
        dragged = false;
        bar.setPointerCapture?.(event.pointerId);
      };
      const move = (event: PointerEvent): void => {
        if (!from || event.pointerId !== from.pointer) return;
        const moved = (event.clientX - from.x) * (rtl() ? -1 : 1);
        if (!dragged && Math.abs(moved) <= CLICK_SLOP_PX) return;
        dragged = true;
        this.setWidth(from.width + moved, false);
        say();
      };
      const up = (event: PointerEvent): void => {
        if (!from || event.pointerId !== from.pointer) return;
        from = null;
        bar.releasePointerCapture?.(event.pointerId);
        if (dragged) this.resized.emit(this.cell.offsetWidth);
      };
      const steps = (): Move[] => [
        { id: 'fit', label: this.words.fit, separator: true },
        { id: 'narrower', label: this.words.narrower, disabled: this.cell.offsetWidth <= this.nasColumnResizeMin() },
        { id: 'wider', label: this.words.wider, disabled: this.cell.offsetWidth >= this.nasColumnResizeMax() },
      ];
      /** The menu of widths, at a point or under the handle: the fit closes it, a step leaves it open for the next. */
      const menu = (at: { readonly x: number; readonly y: number } | undefined): void =>
        this.moves.show({
          host: bar,
          at,
          moves: steps(),
          label: bar.getAttribute('aria-label'),
          part: 'column-resize-moves',
          testId: null,
          pick: (id) => {
            if (id === 'fit') {
              this.moves.close();
              this.fit();
              say();
              bar.focus({ preventScroll: true });
              return;
            }
            this.setWidth(this.cell.offsetWidth + (id === 'wider' ? NAS_RESIZE_STEP_PX : -NAS_RESIZE_STEP_PX), true);
            say();
            this.moves.moves(steps());
          },
          closed: (refocus) => {
            if (refocus) bar.focus({ preventScroll: true });
          },
        });
      const key = (event: KeyboardEvent): void => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          event.stopPropagation();
          menu(undefined);
          return;
        }
        const grow = rtl() ? 'ArrowLeft' : 'ArrowRight';
        const shrink = rtl() ? 'ArrowRight' : 'ArrowLeft';
        const step = event.key === grow || event.key === 'ArrowUp' ? 1 : event.key === shrink || event.key === 'ArrowDown' ? -1 : 0;
        if (step === 0) return;
        event.preventDefault();
        this.setWidth(this.cell.offsetWidth + step * NAS_RESIZE_STEP_PX, true);
        say();
      };
      // A press on the handle is the handle's: it never sorts the column or opens the row. With no drag, it opens the menu of widths.
      // The menu opens under the pointer, so a second click lands on the menu: a double-click is heard by the page, for a moment.
      let twice: { readonly stop: () => void } | null = null;
      const click = (event: MouseEvent): void => {
        event.stopPropagation();
        if (dragged) {
          dragged = false;
          return;
        }
        const pointed = event.clientX !== 0 || event.clientY !== 0;
        menu(pointed ? { x: event.clientX, y: event.clientY } : undefined);
        twice?.stop();
        const view = doc.defaultView;
        if (!pointed || !view) return;
        const again = (second: MouseEvent): void => {
          if (Math.abs(second.clientX - event.clientX) > CLICK_SLOP_PX || Math.abs(second.clientY - event.clientY) > CLICK_SLOP_PX) return;
          second.preventDefault();
          second.stopPropagation();
          twice?.stop();
          this.moves.close();
          this.fit();
          say();
          bar.focus({ preventScroll: true });
        };
        const timer = view.setTimeout(() => twice?.stop(), DOUBLE_CLICK_MS);
        twice = {
          stop: () => {
            view.clearTimeout(timer);
            doc.removeEventListener('dblclick', again, { capture: true });
            twice = null;
          },
        };
        doc.addEventListener('dblclick', again, { capture: true });
      };
      bar.addEventListener('pointerdown', down);
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
      bar.addEventListener('keydown', key);
      bar.addEventListener('click', click);
      destroyRef.onDestroy(() => {
        observer?.disconnect();
        twice?.stop();
        bar.remove();
      });
    });
  }

  /** Sizes the column to its content: its header and the rows drawn now, within the least and the most width. */
  fit(): void {
    const width = columnFitWidth(this.cell);
    if (width !== null) this.setWidth(width, true);
  }

  /**
   * The first time the column has a row to measure, it takes the width of its content, where it was asked to. A width the page
   * wrote in the cell's style stands, and so does one a person set: either ends the wait.
   */
  private fitOnce(): void {
    if (!this.waitsToFit || !(this.nasColumnResizeFit() ?? this.fitColumns)) return;
    if (this.cell.style.width !== '') {
      this.waitsToFit = false;
      return;
    }
    const at = this.cell.cellIndex;
    const bodies = [...(this.cell.closest('table')?.tBodies ?? [])];
    if (!bodies.some((body) => [...body.rows].some((row) => row.cells[at]?.colSpan === 1))) return;
    const width = columnFitWidth(this.cell);
    if (width === null) return;
    this.setWidth(width, false);
  }

  private setWidth(width: number, announce: boolean): void {
    this.waitsToFit = false;
    const next = Math.round(Math.min(this.nasColumnResizeMax(), Math.max(this.nasColumnResizeMin(), width)));
    this.cell.style.width = `${next}px`;
    if (announce) this.resized.emit(next);
  }
}

/** The attribute alone turns it on; `null` and no value at all leave it to the application's default. */
function fitOf(value: boolean | '' | 'true' | 'false' | null | undefined): boolean | null {
  if (value === null || value === undefined) return null;
  return value === '' || value === true || value === 'true';
}

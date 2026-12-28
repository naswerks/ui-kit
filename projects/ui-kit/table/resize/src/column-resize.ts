import {
  DestroyRef,
  Directive,
  ElementRef,
  Renderer2,
  ViewContainerRef,
  afterEveryRender,
  afterNextRender,
  inject,
  input,
  output,
} from '@angular/core';
import { NasIds, ɵinjectWords as injectWords, ɵLazyMenu as LazyMenu } from '@naswerks/ui-kit/core';
import type { NasMenuItem, ɵActionsRequest as ActionsRequest } from '@naswerks/ui-kit/forms/common';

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

/**
 * Lets users drag the edge of a column to change its width.
 *
 * The cell's width is set in pixels; `resized` says the new width so a page can keep it. A click on the handle, with no drag,
 * opens a menu that makes the column narrower or wider a step at a time, and stays open for the next step.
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
  /** The new width, in pixels. */
  readonly resized = output<number>();

  private readonly cell = inject<ElementRef<HTMLTableCellElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly words = injectWords('table', {
    resize: (column) => `Resize ${column}`,
    narrower: 'Narrower',
    wider: 'Wider',
  });
  private readonly listId = `${inject(NasIds).next('nas-column-resize')}-moves`;
  /** The menu a click on the handle opens. */
  private readonly moves = new LazyMenu<ActionsRequest, NasMenuItem>(
    () => import('@naswerks/ui-kit/forms/common').then((entry) => entry.ɵActionsAt),
    inject(ViewContainerRef),
  );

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
    });
    afterNextRender(() => {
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
      const items = (): NasMenuItem[] => [
        { id: 'narrower', label: this.words.narrower, disabled: this.cell.offsetWidth <= this.nasColumnResizeMin() },
        { id: 'wider', label: this.words.wider, disabled: this.cell.offsetWidth >= this.nasColumnResizeMax() },
      ];
      const key = (event: KeyboardEvent): void => {
        const grow = rtl() ? 'ArrowLeft' : 'ArrowRight';
        const shrink = rtl() ? 'ArrowRight' : 'ArrowLeft';
        const step = event.key === grow || event.key === 'ArrowUp' ? 1 : event.key === shrink || event.key === 'ArrowDown' ? -1 : 0;
        if (step === 0) return;
        event.preventDefault();
        this.setWidth(this.cell.offsetWidth + step * NAS_RESIZE_STEP_PX, true);
        say();
      };
      // A press on the handle is the handle's: it never sorts the column or opens the row. With no drag, it opens the menu of steps.
      const click = (event: MouseEvent): void => {
        event.stopPropagation();
        if (dragged) {
          dragged = false;
          return;
        }
        void this.moves.show({
          host: bar,
          at: event.clientX === 0 && event.clientY === 0 ? undefined : { x: event.clientX, y: event.clientY },
          items: items(),
          listId: this.listId,
          label: bar.getAttribute('aria-label'),
          part: 'column-resize-moves',
          testId: null,
          run: (item) => {
            this.setWidth(this.cell.offsetWidth + (item.id === 'wider' ? NAS_RESIZE_STEP_PX : -NAS_RESIZE_STEP_PX), true);
            say();
            this.moves.items(items());
          },
          dismiss: (why) => {
            if (this.moves.remove() && why !== 'outside') bar.focus({ preventScroll: true });
          },
        });
      };
      bar.addEventListener('pointerdown', down);
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
      bar.addEventListener('keydown', key);
      bar.addEventListener('click', click);
      destroyRef.onDestroy(() => {
        observer?.disconnect();
        this.moves.remove();
        bar.remove();
      });
    });
  }

  private setWidth(width: number, announce: boolean): void {
    const next = Math.round(Math.min(this.nasColumnResizeMax(), Math.max(this.nasColumnResizeMin(), width)));
    this.cell.style.width = `${next}px`;
    if (announce) this.resized.emit(next);
  }
}

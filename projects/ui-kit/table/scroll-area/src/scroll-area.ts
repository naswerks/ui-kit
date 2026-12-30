import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Directive,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  booleanAttribute,
  contentChild,
  inject,
  input,
} from '@angular/core';
import { NasTable } from '@naswerks/ui-kit/table/source';

/** The least height a scroll area that fills the window keeps, in pixels, however little the window leaves it. */
export const NAS_TABLE_SCROLL_MIN_PX = 240;

/** The room a scroll area that fills the window leaves under the page's content below it, in pixels. */
export const NAS_TABLE_SCROLL_GAP_PX = 16;

/**
 * A scrolling area for a table. It fills the rest of the window and remembers its scroll position.
 *
 * It fills what the page leaves: down to the window's foot, the page's own
 * content below it kept in view; in a flex column that sizes it (`flex-1`), set `nasTableScrollFill="false"`. It keeps where its
 * last scroll left it in the table's source as it is destroyed, and puts it back once the rows have drawn when a table over the
 * same source is drawn again. The table's virtual rows and infinite scroll read it as their scroller.
 */
@Directive({
  selector: '[nasTableScroll]',
  exportAs: 'nasTableScroll',
  host: { class: 'block min-h-0 overflow-auto print:max-h-none print:overflow-visible', 'data-part': 'table-scroll' },
})
export class NasTableScroll {
  /** Fills the rest of the window. Turn it off if the parent element sets the height. @default true */
  readonly nasTableScrollFill = input(true, { transform: booleanAttribute });

  /** The scrolling element. */
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly table = contentChild(NasTable, { descendants: true });
  private readonly view = inject(DOCUMENT).defaultView;
  private restored = false;
  // Where the area was at its last scroll: by the time a destroyed view's hooks run, its element has left the page and reads 0.
  private top: number | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => this.table()?.nasTable().keepScroll(this.top));
    // Put the kept scroll back once the rows have drawn and the area can scroll, never before: before, it is too short to hold it.
    afterRenderEffect(() => this.restore());
    afterNextRender(() => {
      if (!this.view) return;
      const fit = (): void => this.fit();
      const scrolled = (): void => {
        this.top = this.element.scrollTop;
      };
      this.element.addEventListener('scroll', scrolled, { passive: true });
      this.view.addEventListener('resize', fit);
      const Observer = this.view.ResizeObserver;
      const observer = Observer ? new Observer(fit) : null;
      observer?.observe(this.element.ownerDocument.body);
      destroyRef.onDestroy(() => {
        this.element.removeEventListener('scroll', scrolled);
        this.view?.removeEventListener('resize', fit);
        observer?.disconnect();
      });
      fit();
    });
  }

  /** Scrolls to where the area was when its table was last destroyed, once its rows are drawn and it can scroll. */
  private restore(): void {
    const source = this.table()?.nasTable();
    if (!source || this.restored) return;
    const kept = source.keptScroll();
    const drawn = source.ɵheld().length > 0;
    if (kept === null) {
      if (drawn) this.restored = true;
      return;
    }
    const room = this.element.scrollHeight - this.element.clientHeight;
    if (!drawn || room <= 0) return;
    this.element.scrollTop = Math.min(kept, room);
    this.top = this.element.scrollTop;
    this.restored = true;
  }

  /** Sets the area's height to what the window leaves under its top, less the page's content below it. */
  private fit(): void {
    const view = this.view;
    if (!view || !this.nasTableScrollFill() || view.matchMedia?.('print').matches) {
      this.element.style.maxHeight = '';
      return;
    }
    const box = this.element.getBoundingClientRect();
    const top = box.top + view.scrollY;
    // What the page draws after the area, in its own column: the elements after it, up to the page's main area, and their gaps.
    let below = NAS_TABLE_SCROLL_GAP_PX;
    for (let at: Element | null = this.element; at && at !== at.ownerDocument.body && at.localName !== 'main'; at = at.parentElement) {
      for (let next = at.nextElementSibling; next; next = next.nextElementSibling) {
        const style = view.getComputedStyle(next);
        if (style.position === 'absolute' || style.position === 'fixed') continue;
        below += next.getBoundingClientRect().height + parseFloat(style.marginTop || '0') + parseFloat(style.marginBottom || '0');
      }
    }
    const room = Math.max(NAS_TABLE_SCROLL_MIN_PX, Math.floor(view.innerHeight - top - below));
    const next = `${room}px`;
    if (this.element.style.maxHeight !== next) this.element.style.maxHeight = next;
    this.restore();
  }
}

/**
 * Keeps the table header in view.
 *
 * A second row (a grouped header, a row of filters) sticks with the first. In print it is an ordinary header.
 */
@Directive({
  selector: 'thead[nasStickyHeader]',
  host: { class: 'sticky top-0 z-[2] bg-base-100 print:static', 'data-part': 'sticky-header' },
})
export class NasStickyHeader {}

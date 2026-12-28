import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, afterNextRender, afterRenderEffect, inject, input } from '@angular/core';
import { NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable } from '@naswerks/ui-kit/table/source';

/**
 * Loads more rows when the user gets near the end of the table. Needs a source in `append` mode.
 *
 * It follows whatever scrolls the table: its scroll area, a scroller of the
 * page's own, or the page. While the table is not shown, or is being printed, it asks for nothing.
 */
@Directive({ selector: 'table[nasInfiniteScroll]', host: { 'data-infinite-scroll': '' } })
export class NasInfiniteScroll {
  /** How close to the end the next page starts loading, in pixels. @default 600 */
  readonly nasInfiniteScrollMargin = input(600);

  private readonly host = inject<ElementRef<HTMLTableElement>>(ElementRef).nativeElement;
  private readonly table = inject(NasTable);
  private readonly area = inject(NasTableScroll, { optional: true });
  private readonly doc = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterRenderEffect(() => {
      const source = this.table.nasTable();
      source.rows();
      source.tail();
      this.check();
    });
    afterNextRender(() => {
      const view = this.doc.defaultView;
      if (!view) return;
      const check = (): void => this.check();
      // Heard on its way down, so a scroll of any scroller around the table counts: a scroll event does not bubble.
      view.addEventListener('scroll', check, { capture: true, passive: true });
      view.addEventListener('resize', check, { passive: true });
      // A table shown again, or an area grown taller, scrolls nothing and may still have its end in view.
      const Observer = view.ResizeObserver;
      const observer = Observer ? new Observer(check) : null;
      observer?.observe(this.host);
      if (this.area) observer?.observe(this.area.element);
      this.destroyRef.onDestroy(() => {
        view.removeEventListener('scroll', check, { capture: true });
        view.removeEventListener('resize', check);
        observer?.disconnect();
      });
    });
  }

  /** How far the end of the rows is below the screen, in pixels: below the foot of the window, or of the scroll area inside it. */
  private left(view: Window): number {
    const foot = this.area?.element.getBoundingClientRect().bottom ?? view.innerHeight;
    return this.host.getBoundingClientRect().bottom - Math.min(foot, view.innerHeight);
  }

  private check(): void {
    const source = this.table.nasTable();
    if (source.mode !== 'append' || source.state() !== 'ready' || source.tail() !== 'idle') return;
    const view = this.doc.defaultView;
    // A table that is not shown measures 0, and one in print stands whole: neither has an end that comes near.
    if (!view || this.host.checkVisibility?.() === false || view.matchMedia?.('print').matches) return;
    if (this.left(view) <= this.nasInfiniteScrollMargin()) void source.loadMore();
  }
}

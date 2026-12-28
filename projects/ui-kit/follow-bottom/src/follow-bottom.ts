import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, Injector, Renderer2, afterNextRender, inject, input, signal } from '@angular/core';

/** Within this many pixels of the bottom, the reader is following the end of the list; further up, they have left it. */
export const NAS_FOLLOW_SLACK_PX = 48;

/**
 * Keeps a scrolling list at the newest item, until the user scrolls up.
 *
 * A reader leaves by scrolling up past the slack, and is back once they reach the bottom; a list
 * that grows never turns following off.
 *
 * - **One native, passive scroll listener**, never a template `(scroll)`: a template listener marks the view and every ancestor
 *   for checking on each scroll. It lives and dies with its element.
 * - **No timer:** the bottom is measured after the next render and then the next frame, from the document's own window. A row
 *   that takes its height after the render (a part laying itself out, a drawing arriving) is measured at that height; measured
 *   straight after the render, the scroll would land short of it, and the scroll event that follows would read the reader as
 *   having left the bottom. A server render schedules nothing.
 * - The host's own work on a scroll (loading older rows at the top) rides `nasFollowBottomScrolled`, called from the listener.
 * - **A row that grows where it stands is followed too.** Each row is watched by one `ResizeObserver`; a reader at the bottom is
 *   kept there, and a reader who scrolled up is left where they are. Rows added later are watched as they arrive. Where there is
 *   no `ResizeObserver` (a server render, jsdom) nothing is watched.
 * - **Rows that shrink or leave can bring the bottom to the reader**, with no scroll to say so: a list replaced by a short one. The
 *   reader is measured again then, and follows if the bottom is where they are.
 */
@Directive({
  selector: '[nasFollowBottom]',
  exportAs: 'nasFollowBottom',
})
export class NasFollowBottom {
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);

  /** How close to the bottom still counts as the bottom, in pixels. @default 48 */
  readonly slack = input(NAS_FOLLOW_SLACK_PX, { alias: 'nasFollowBottomSlack' });
  /** A function to call on every scroll, for example to load older items. @default null */
  readonly scrolled = input<((el: HTMLElement) => void) | null>(null, { alias: 'nasFollowBottomScrolled' });

  private readonly following = signal(true);
  private readonly arrivedCount = signal(0);
  /** The scroll and the list's height as last read, which a scroll is judged against; null before the first reading. */
  private last: { readonly top: number; readonly height: number } | null = null;
  /** Whether the list is following the newest item. */
  readonly atBottom = this.following.asReadonly();
  /** How many items arrived while the user was scrolled up. */
  readonly newCount = this.arrivedCount.asReadonly();

  constructor() {
    const off = inject(Renderer2).listen(this.host, 'scroll', () => this.onScroll(), { passive: true });
    const destroyed = inject(DestroyRef);
    destroyed.onDestroy(off);
    const stopWatching = this.watchRows();
    if (stopWatching) destroyed.onDestroy(stopWatching);
  }

  /** Each row's size, watched: a row that grows while the reader is at the bottom keeps them there. */
  private watchRows(): (() => void) | null {
    const view = this.host.ownerDocument.defaultView;
    const Sizes = view?.ResizeObserver;
    const Rows = view?.MutationObserver;
    if (!Sizes || !Rows) return null;
    const sizes = new Sizes(() => {
      if (this.atBottom()) this.toBottom();
      else this.measure();
    });
    for (const row of Array.from(this.host.children)) sizes.observe(row);
    const rows = new Rows((changes) => {
      for (const change of changes) {
        for (const node of Array.from(change.addedNodes)) if (node.nodeType === 1) sizes.observe(node as Element);
        for (const node of Array.from(change.removedNodes)) if (node.nodeType === 1) sizes.unobserve(node as Element);
        // The rows that left may take the scroll up with them, however many came: that is no reader leaving.
        if (change.removedNodes.length > 0) this.last = { top: 0, height: 0 };
      }
      if (!this.atBottom()) this.measure();
    });
    rows.observe(this.host, { childList: true });
    return () => {
      rows.disconnect();
      sizes.disconnect();
    };
  }

  /**
   * A reader leaves by scrolling up, past the slack. A scroll that moved nothing up is no leaving: a row that grew took the end away,
   * and the browser may have moved the scroll down to hold the rows in place, before the row's size was heard of. Nor is one that
   * went up because the list lost some of its height.
   */
  private onScroll(): void {
    const { scrollTop, scrollHeight } = this.host;
    const wentUp = !this.last || (scrollTop < this.last.top && scrollHeight >= this.last.height);
    if (wentUp && !this.nearBottom()) this.following.set(false);
    this.measure();
    this.scrolled()?.(this.host);
  }

  /** Whether the bottom is within the slack. */
  private nearBottom(): boolean {
    const el = this.host;
    return el.scrollHeight - el.scrollTop - el.clientHeight < this.slack();
  }

  /** Reads where the reader is. At the bottom they follow, and nothing is counted. */
  private measure(): void {
    if (this.nearBottom()) {
      this.following.set(true);
      this.arrivedCount.set(0);
    }
    this.last = { top: this.host.scrollTop, height: this.host.scrollHeight };
  }

  private toBottom(): void {
    this.host.scrollTop = this.host.scrollHeight;
    this.last = { top: this.host.scrollTop, height: this.host.scrollHeight };
  }

  /** Scrolls to the bottom and follows again. */
  jump(): void {
    this.toBottom();
    this.following.set(true);
    this.arrivedCount.set(0);
  }

  /** Adds to the number of new items, if the user has scrolled up. */
  arrived(n: number): void {
    if (n > 0 && !this.atBottom()) this.arrivedCount.update((count) => count + n);
  }

  // The list grew: a reader at the bottom is kept there once the new rows have painted, after the next render and then the next
  // frame. It asks again then: a reader who scrolled up while it waited has left the bottom, and is left where they are. One who had
  // left is measured first: a list replaced by a short one may have brought the bottom to them.
  /** Call this after you add items, to keep the list at the bottom. */
  follow(): void {
    if (!this.atBottom()) this.measure();
    if (!this.atBottom()) return;
    afterNextRender(
      () => {
        this.document.defaultView?.requestAnimationFrame(() => {
          if (this.atBottom()) this.toBottom();
        });
      },
      { injector: this.injector },
    );
  }
}

import { DestroyRef, Injector, afterNextRender, inject, untracked, type ElementRef, type Signal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { pathOf } from './expansion';

/** What scrolls inside a page: the kit's page frames fill the page's area and scroll in its place. */
const FRAME_SCROLLERS = '[data-part="frame-columns"], [data-part="frame-body"], [data-part="frame-cards"]';

/** What a person does to move the page: from then on its place is theirs. */
const ACTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Where each page stands in the shell's scroll area. A browser opens a new page at its top and brings a page gone back to where it
 * was left, for the window's own scroll alone, and the router's scrolling features do the same. A page in the shell scrolls inside
 * the shell, so the shell does it: for its column, for its page's area, and for the body of a page frame inside it.
 *
 * A page is new when its path changes; another query or fragment on the same path leaves it where it is, and so does a navigation
 * with `scroll: 'manual'`. A page gone back to that is still loading is brought to its place as it grows, until the person moves it.
 * Called in an injection context; on a server it does nothing.
 */
export function keepScrollPlaces(column: Signal<ElementRef<HTMLElement>>, area: Signal<ElementRef<HTMLElement>>): void {
  const router = inject(Router);
  const injector = inject(Injector);
  const destroyRef = inject(DestroyRef);

  afterNextRender(() => {
    const page = untracked(area).nativeElement;
    const view = page.ownerDocument.defaultView;
    if (!view) return;
    const scrollers = (): Element[] => [untracked(column).nativeElement, page, ...page.querySelectorAll(FRAME_SCROLLERS)];
    /** Each entry of the history by its navigation's id and its address: a reload counts the ids from one again. */
    const places = new Map<string, readonly number[]>();
    /** The path being left; null on the application's first navigation, which moves nothing. */
    let from: string | null = null;
    let returning: readonly number[] | undefined;
    let waiting: (() => void) | null = null;
    const release = (): void => {
      waiting?.();
      waiting = null;
    };

    /** Moves the scrollers to a place; true when each is there, false while one is still too short. */
    const moveTo = (place: readonly number[]): boolean => {
      const drawn = scrollers();
      place.forEach((top, i) => {
        const scroller = drawn[i];
        if (scroller) scroller.scrollTop = top;
      });
      return place.every((top, i) => Math.abs((drawn[i]?.scrollTop ?? 0) - top) <= 1);
    };
    const bringBack = (place: readonly number[]): void => {
      const drawn = afterNextRender(
        () => {
          if (moveTo(place)) return;
          const observer = new view.MutationObserver(() => {
            if (moveTo(place)) release();
          });
          observer.observe(page, { childList: true, subtree: true });
          for (const act of ACTS) view.addEventListener(act, release, { capture: true, passive: true });
          waiting = () => {
            observer.disconnect();
            for (const act of ACTS) view.removeEventListener(act, release, { capture: true });
          };
        },
        { injector },
      );
      waiting = () => drawn.destroy();
    };

    const subscription = router.events.subscribe((event) => {
      if (event instanceof NavigationStart) {
        release();
        const here = untracked(router.lastSuccessfulNavigation);
        from = here && pathOf(router.url);
        if (here)
          places.set(
            `${here.id} ${router.url}`,
            scrollers().map((scroller) => scroller.scrollTop),
          );
        returning = event.restoredState ? places.get(`${event.restoredState.navigationId} ${event.url}`) : undefined;
      } else if (event instanceof NavigationEnd && from !== null) {
        if (returning) bringBack(returning);
        else if (pathOf(event.urlAfterRedirects) !== from && untracked(router.currentNavigation)?.extras.scroll !== 'manual')
          for (const scroller of scrollers()) scroller.scrollTop = 0;
      }
    });
    destroyRef.onDestroy(() => {
      subscription.unsubscribe();
      release();
    });
  });
}

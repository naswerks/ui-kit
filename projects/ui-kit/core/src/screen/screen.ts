import { DestroyRef, Signal, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';

/**
 * The two widths a part may ask about in TypeScript: Tailwind's `md` and `xl`, at the same rems as the CSS, so a template's
 * `md:` and this signal turn over at the same pixel. A host whose Tailwind moves these keys keeps its own signals.
 */
export const NAS_MIN_WIDTH_QUERIES = { md: '(min-width: 48rem)', xl: '(min-width: 80rem)' } as const;

/** The pointer query: a touch screen's primary pointer. */
export const NAS_COARSE_POINTER_QUERY = '(pointer: coarse)';

/** The short screen: a touch screen under 30rem tall, such as a phone held sideways, which is `md` wide and short. */
export const NAS_SHORT_SCREEN_QUERY = '(pointer: coarse) and (max-height: 30rem)';

/** One media query as a signal that follows the browser while the app runs; `serverValue` where there is no window. */
function injectMedia(query: string, serverValue: boolean): Signal<boolean> {
  const list = inject(DOCUMENT).defaultView?.matchMedia?.(query);
  const value = signal(list ? list.matches : serverValue);
  if (list) {
    const follow = (event: MediaQueryListEvent) => value.set(event.matches);
    list.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() => list.removeEventListener('change', follow));
  }
  return value.asReadonly();
}

// Whether the window is at least `md` (48rem) or `xl` (80rem) wide. Only for what CSS cannot decide; a layout a utility can say
// (`md:`, `max-md:`) stays a utility. `true` where there is no window: a server-rendered page is a desktop until the browser says
// otherwise. It reads `inject(DOCUMENT).defaultView`, never a global, so it is safe on a server.
/** A signal for whether the window is at least `md` or `xl` wide. It's true on the server. */
export function injectMinWidth(breakpoint: keyof typeof NAS_MIN_WIDTH_QUERIES): Signal<boolean> {
  return injectMedia(NAS_MIN_WIDTH_QUERIES[breakpoint], true);
}

/** A signal for whether the user mainly uses touch, as on a phone or tablet. It's false on the server. */
export function injectCoarsePointer(): Signal<boolean> {
  return injectMedia(NAS_COARSE_POINTER_QUERY, false);
}

/** A signal for whether it's a touch screen under 30rem tall, such as a phone held sideways. It's false on the server. */
export function injectShortScreen(): Signal<boolean> {
  return injectMedia(NAS_SHORT_SCREEN_QUERY, false);
}

import { Location } from '@angular/common';
import { inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';

/**
 * The page's address, as a signal that follows the router. Until the first navigation ends the router says `/`, whatever page was
 * opened, so it starts at the browser's own address: a page drawn on a server then keeps the menu it came with. Call in an
 * injection context.
 */
export function injectPageUrl(): Signal<string> {
  const router = inject(Router);
  const opened = router.navigated ? router.url : inject(Location).path() || '/';
  return toSignal(
    router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: opened },
  );
}

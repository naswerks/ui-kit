import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, PLATFORM_ID, computed, inject, type Signal } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { NasConfirm } from '@naswerks/ui-kit/confirm';
import { ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';

/** A leave guard. */
export interface NasLeaveGuard {
  // The page holds what it has not saved, as a signal: it follows `unsaved` where `unsaved` reads signals (a signal form). The
  // guard itself never trusts it: the browser's unload and `ask()` each call `unsaved` afresh, so a reactive form's or
  // `ngModel`'s `dirty`, which no signal carries, is read as it is at that moment.
  /** Whether there are unsaved changes. It only updates if your function reads signals. */
  readonly unsaved: Signal<boolean>;
  /** Asks the user whether to leave. Returns true right away if there is nothing to save. */
  ask(): Promise<boolean>;
}

/** The options for a leave guard. */
export interface NasLeaveGuardOptions {
  /** The test ID of the dialog. The buttons are `{id}-confirm` and `{id}-cancel`. The default is `leave`. */
  readonly testId?: string | null;
}

/** A page that has a leave guard. */
export interface NasLeavePage {
  readonly leaveGuard: NasLeaveGuard;
}

// The page's leave guard, made in its injection context (a field of the routed component): while `unsaved()` is true, the browser's
// own unload (closing the tab, reloading, typing an address) shows the browser's sentence, which is all a page may show there; and
// `ask()` asks in the kit's dialog, which the route's `canDeactivate: [confirmLeave]` uses for a move inside the application. Both
// call the one `unsaved` at the moment they ask, so every way a form binds works: signal forms, reactive forms, `[(ngModel)]` and a
// plain field. The unload is let go when the page goes; on a server there is none.
//
//     export class InvoiceEditor implements NasLeavePage {
//       readonly leaveGuard = injectLeaveGuard(() => this.form().dirty());
//     }
//     { path: 'invoices/:id', component: InvoiceEditor, canDeactivate: [confirmLeave] }
/** Warns the user before they leave a page with unsaved changes. Create it in a field called `leaveGuard`, and add `confirmLeave` to the route for moves inside the app. */
export function injectLeaveGuard(unsaved: () => boolean, options: NasLeaveGuardOptions = {}): NasLeaveGuard {
  const { testId = 'leave' } = options;
  const confirm = inject(NasConfirm);
  const words = injectWords('leave', {
    heading: 'Leave without saving?',
    body: 'What you changed on this page is not saved.',
    leave: 'Leave',
  });
  const view = isPlatformBrowser(inject(PLATFORM_ID)) ? inject(DOCUMENT).defaultView : null;
  const holding = computed(unsaved);
  const onUnload = (event: BeforeUnloadEvent): void => {
    if (!unsaved()) return;
    event.preventDefault();
    // An older browser shows its sentence only for a return value; the words themselves are never shown.
    event.returnValue = '';
  };
  view?.addEventListener('beforeunload', onUnload);
  inject(DestroyRef).onDestroy(() => view?.removeEventListener('beforeunload', onUnload));
  return {
    unsaved: holding,
    ask: async () => {
      if (!unsaved()) return true;
      const outcome = await confirm.ask({ heading: words.heading, body: words.body, act: words.leave, danger: true, testId });
      return outcome.confirmed;
    },
  };
}

/** Add this to a route's `canDeactivate` to use the leave guard. */
export const confirmLeave: CanDeactivateFn<NasLeavePage> = (page) => page?.leaveGuard?.ask() ?? true;

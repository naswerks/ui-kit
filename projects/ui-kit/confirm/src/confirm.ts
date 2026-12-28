import { DOCUMENT } from '@angular/common';
import { ApplicationRef, EnvironmentInjector, Injectable, afterNextRender, createComponent, inject } from '@angular/core';
import { NasConfirmDialog } from './confirm-dialog';
import type { NasConfirmOptions, NasConfirmOutcome } from './confirm-options';

// Asks a person to confirm an act, and runs it: `ask()` opens a small modal dialog with the question, the act's button and Cancel,
// and answers when it closes. Given `run`, the dialog stays open while the act runs (busy, a second press refused, none of its
// doors closing it), shows the act's failure inside and stays open for another try, and closes when the act succeeds, so the
// act's busy state and its failure always have a place to show.
//
// ```ts
// const outcome = await inject(NasConfirm).ask({
//   heading: 'Delete the source',
//   context: source.name,
//   body: 'Its documents and their chunks go with it.',
//   act: 'Delete',
//   danger: true,
//   affected: source.views,
//   run: () => firstValueFrom(this.http.delete(`/sources/${source.id}`)),
// });
// ```
//
// Kinds of confirmation (delete, remove, erase), their words and who may do them are the host's: a wrapper of a few lines over
// `ask()`.
/** Asks the user to confirm an action in a dialog, then runs it. */
@Injectable({ providedIn: 'root' })
export class NasConfirm {
  private readonly app = inject(ApplicationRef);
  private readonly injector = inject(EnvironmentInjector);
  private readonly doc = inject(DOCUMENT);

  /** Opens the confirmation and returns the result when it closes. */
  ask<T = unknown>(options: NasConfirmOptions<T>): Promise<NasConfirmOutcome<T>> {
    return new Promise((answer) => {
      const ref = createComponent(NasConfirmDialog, { environmentInjector: this.injector });
      ref.setInput('options', options);
      this.app.attachView(ref.hostView);
      this.doc.body.appendChild(ref.location.nativeElement);
      const done = ref.instance.settled.subscribe((outcome) => {
        done.unsubscribe();
        answer(outcome as NasConfirmOutcome<T>);
        this.app.detachView(ref.hostView);
        ref.destroy();
      });
      ref.changeDetectorRef.detectChanges();
      afterNextRender(() => ref.instance.show(), { injector: ref.injector });
    });
  }
}

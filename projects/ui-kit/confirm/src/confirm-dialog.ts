import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  effect,
  inject,
  input,
  isSignal,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NasAriaIds, NasGlyph, NasIds, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasDialog } from '@naswerks/ui-kit/dialog';
import type { NasConfirmOptions, NasConfirmOutcome } from './confirm-options';

/** How many affected things are listed before "and N more". */
const SHOWN = 5;

/** An act's failure in words: its own message, or its text. */
function failureOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message;
  return String(error);
}

/**
 * The confirmation `NasConfirm.ask()` draws: a small dialog with the question, what else the act reaches, a phrase to type when
 * asked, the act's failure when it fails, and the act's button before Cancel. Made and removed by the service.
 */
@Component({
  selector: 'nas-confirm-dialog',
  imports: [NasAriaIds, NasDialog, NasGlyph, NasTestId, NgTemplateOutlet],
  templateUrl: './confirm-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
})
export class NasConfirmDialog {
  /** What the confirmation asks and does. */
  readonly options = input.required<NasConfirmOptions>();
  /** The confirmation ended, and how. */
  readonly settled = output<NasConfirmOutcome>();

  protected readonly words = injectWords('confirm', {
    cancel: 'Cancel',
    more: (count) => `and ${count} more`,
    fewer: 'Show fewer',
    phrase: (phrase) => `Type ${phrase} to confirm`,
    failed: 'Something went wrong:',
    loading: 'Loading…',
  });
  protected readonly dialog = viewChild.required(NasDialog);
  protected readonly phraseId = inject(NasIds).next('nas-confirm-phrase');
  protected readonly listId = `${this.phraseId}-affected`;

  protected readonly typed = signal('');
  protected readonly running = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly showAll = signal(false);
  private readonly loaded = signal(false);
  private outcome: NasConfirmOutcome = { confirmed: false };

  protected readonly body = computed(() => this.options().body ?? null);
  protected readonly bodyTemplate = computed(() => {
    const body = this.body();
    return body instanceof TemplateRef ? body : null;
  });
  protected readonly bodyText = computed(() => {
    const body = this.body();
    return typeof body === 'string' ? body : null;
  });
  protected readonly affected = computed(() => this.options().affected ?? []);
  protected readonly shownAffected = computed(() => (this.showAll() ? this.affected() : this.affected().slice(0, SHOWN)));
  protected readonly hidden = computed(() => Math.max(0, this.affected().length - SHOWN));
  /** Whether what the act needs has loaded. */
  protected readonly ready = computed(() => {
    const ready = this.options().ready;
    if (!ready) return true;
    if (isSignal(ready)) return ready();
    return this.loaded();
  });
  protected readonly phraseMatches = computed(() => {
    const { phrase, phraseAnyCase } = this.options();
    if (!phrase) return true;
    const typed = this.typed().trim();
    // Capitals alone are set aside: an accent is still a different letter.
    return phraseAnyCase ? typed.localeCompare(phrase, undefined, { sensitivity: 'accent' }) === 0 : typed === phrase;
  });
  /** The act is offered: it has loaded, its phrase is typed, and it is not already running. */
  protected readonly canAct = computed(() => this.ready() && this.phraseMatches() && !this.running());
  protected readonly confirmId = computed(() => testIdOf(this.options().testId ?? null, 'confirm'));
  protected readonly cancelId = computed(() => testIdOf(this.options().testId ?? null, 'cancel'));
  protected readonly phraseTestId = computed(() => testIdOf(this.options().testId ?? null, 'phrase'));

  constructor() {
    // A promise that holds the act lets it go when it settles, kept or failed.
    effect((onCleanup) => {
      const ready = this.options().ready;
      if (!ready || isSignal(ready)) return;
      untracked(() => this.loaded.set(false));
      let live = true;
      void Promise.resolve(ready).then(
        () => live && this.loaded.set(true),
        () => live && this.loaded.set(true),
      );
      onCleanup(() => (live = false));
    });
  }

  /** Opens the confirmation. */
  show(): void {
    this.dialog().show();
  }

  protected onTyped(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
  }

  /** The act's button: refused while it runs or before it is offered; runs the act inside the open confirmation. */
  protected async act(): Promise<void> {
    if (!this.canAct()) return;
    const run = this.options().run;
    if (!run) {
      this.outcome = { confirmed: true, result: undefined };
      this.dialog().close();
      return;
    }
    this.running.set(true);
    this.failure.set(null);
    try {
      const result = await run();
      this.outcome = { confirmed: true, result };
      this.running.set(false);
      this.dialog().close();
    } catch (error) {
      this.running.set(false);
      this.failure.set(failureOf(error));
    }
  }

  protected cancel(): void {
    if (this.running()) return;
    this.dialog().close();
  }

  protected onClosed(): void {
    this.settled.emit(this.outcome);
  }
}

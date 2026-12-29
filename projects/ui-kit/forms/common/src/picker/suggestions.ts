import { DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { NAS_UI_KIT } from '@naswerks/ui-kit/core';
import type { NasOption, NasPickerKey } from '../option/option';

/** A function that loads options for a search text. The signal tells you when the search is cancelled. */
export type NasSuggest<T = string> = (text: string, signal: AbortSignal) => readonly NasOption<T>[] | Promise<readonly NasOption<T>[]>;

/** What the asks read from their picker, and the one thing they tell it. */
interface Asker<T> {
  /** The host's function, or null when the picker narrows its own options. */
  suggest(): NasSuggest<T> | null;
  key(): NasPickerKey<T>;
  /** The text in the picker's box now. */
  text(): string;
  /** Whether the picker's list is open. */
  open(): boolean;
  /** An ask for a text begins. */
  asked(text: string): void;
}

/**
 * One picker's asks of its host's `suggest`: an ask goes out a moment after the last keystroke (`behavior.suggestDelayMs`) or at
 * once as the list opens, aborts the one before it, and an answer for text no longer in the box is dropped. A failed ask keeps no
 * answer, so the next opening asks again. Every option answered is remembered by its key while the picker lives, so a pick keeps its
 * words after a later search leaves it out.
 */
export class Suggestions<T> {
  private readonly delayMs = inject(NAS_UI_KIT).behavior.suggestDelayMs;
  private readonly last = signal<{
    readonly suggest: NasSuggest<T>;
    readonly text: string;
    readonly options: readonly NasOption<T>[];
  } | null>(null);
  private readonly isAsking = signal(false);
  private readonly isPausing = signal(false);
  private readonly hasFailed = signal(false);
  private readonly remembered = signal<ReadonlyMap<string, NasOption<T>>>(new Map());
  private timer: ReturnType<typeof setTimeout> | undefined;
  private asked: AbortController | null = null;

  /** An ask is out. */
  readonly asking = this.isAsking.asReadonly();
  /** The last ask failed, and none has gone out since. */
  readonly failed = this.hasFailed.asReadonly();
  /** Every option answered so far, by its key. */
  readonly seen = this.remembered.asReadonly();
  /**
   * The options in hand are the ones for the text in the box: no ask waits for the typing to pause and none is out, and under
   * `suggest` its last answer is for this text.
   */
  readonly settled = computed(() => {
    if (this.isPausing() || this.isAsking()) return false;
    const suggest = this.picker.suggest();
    if (!suggest) return true;
    const last = this.last();
    return last !== null && last.suggest === suggest && last.text === this.picker.text();
  });
  /** The host's last answer; none under a function that has not answered yet. */
  readonly answers = computed((): readonly NasOption<T>[] => {
    const last = this.last();
    return last && last.suggest === this.picker.suggest() ? last.options : [];
  });

  constructor(private readonly picker: Asker<T>) {
    inject(DestroyRef).onDestroy(() => this.stop());
    // Another function: what the one before was asked no longer matters, and an open list asks the new one.
    effect(() => {
      this.picker.suggest();
      untracked(() => {
        // Read first: a list that holds nothing but its loading line shuts as the ask is let go.
        const open = this.picker.open();
        this.stop();
        if (open) this.askNow();
      });
    });
  }

  /** The list is behind the text: `suggest` is asked for it, or waits for the typing to pause. */
  get behind(): boolean {
    return this.picker.suggest() !== null && (this.timer !== undefined || this.asked !== null);
  }

  /** A person typed: ask for the text once the typing pauses, the earlier ask let go. */
  askSoon(text: string): void {
    this.stop();
    this.isPausing.set(true);
    this.timer = setTimeout(() => void this.ask(text), this.delayMs);
  }

  /** The list opened: ask now for the text in the box, unless its answer is here or on its way. */
  askNow(): void {
    const suggest = this.picker.suggest();
    const last = this.last();
    if (!suggest || this.behind || (last?.suggest === suggest && last.text === this.picker.text())) return;
    // The answer held is for another text: it would show under this one until the new answer comes.
    this.last.set(null);
    void this.ask(this.picker.text());
  }

  /** Asks again after a failure. */
  retry(): void {
    this.stop();
    void this.ask(this.picker.text());
  }

  /** Lets go of the ask that waits or is out. */
  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.asked?.abort();
    this.asked = null;
    this.isAsking.set(false);
    this.isPausing.set(false);
  }

  private async ask(text: string): Promise<void> {
    this.timer = undefined;
    this.isPausing.set(false);
    this.picker.asked(text);
    const suggest = this.picker.suggest();
    if (!suggest) return;
    const controller = new AbortController();
    this.asked = controller;
    this.isAsking.set(true);
    this.hasFailed.set(false);
    let answer: readonly NasOption<T>[] | null = null;
    try {
      answer = await suggest(text, controller.signal);
    } catch {
      // Said in the list, with Retry.
    }
    // Let go of meanwhile: a newer ask, or none, has its place.
    if (this.asked !== controller) return;
    this.asked = null;
    this.isAsking.set(false);
    if (this.picker.text() !== text) return;
    if (answer) this.remember(answer);
    this.last.set(answer && { suggest, text, options: answer });
    this.hasFailed.set(!answer);
  }

  private remember(options: readonly NasOption<T>[]): void {
    const key = this.picker.key();
    this.remembered.update((seen) => new Map([...seen, ...options.map((option) => [key(option.value), option] as const)]));
  }
}

import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { NAS_UI_KIT, NasGlyph, NasTestId, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';

/** What the button says after a press: nothing yet, the copy landed, or the browser refused it. */
type CopyState = 'rest' | 'copied' | 'failed';

/**
 * A button that copies text and shows a check when it's done.
 *
 * Nothing to copy, the button is disabled. Labelled, it is an outline button; with an empty `label`, the glyph alone on a
 * ghost button, named from `name` ("Copy branch").
 *
 * A copy that fails (the browser refuses the clipboard, a source brings nothing) says so for as long as a copy that landed would:
 * the cross in the error color and "Could not copy". A screen reader hears both outcomes from a polite live region beside the
 * button (`data-part="copy-status"`), never a "Copied" that did not happen. How long it says either is
 * `provideUiKit({ behavior: { copiedMs } })`.
 */
@Component({
  selector: 'nas-copy-button',
  imports: [NasGlyph, NasTestId],
  templateUrl: './copy-button.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasCopyButton {
  /** The text to copy. Without it, the button is disabled unless you set `source`. */
  readonly text = input.required<string | null>();
  /** The text on the button. Without it, the button says "Copy". Set it to an empty text to show only the icon. @default null */
  readonly label = input<string | null>(null);
  /** What is being copied, for the label of an icon-only button, such as "Copy branch". @default null */
  readonly name = input<string | null>(null);
  /** Loads the text when the button is clicked. Use it for text that's too large to load up front. @default null */
  readonly source = input<(() => Promise<string | null>) | null>(null);
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);

  private readonly kit = inject(NAS_UI_KIT);
  private readonly view = inject(DOCUMENT).defaultView;
  protected readonly words = injectWords('copy', {
    copy: 'Copy',
    copied: 'Copied',
    failed: 'Could not copy',
    named: (name) => (name ? `Copy ${name}` : 'Copy'),
  });
  protected readonly state = signal<CopyState>('rest');
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.clearTimer());
  }

  /** The visible words at rest: the use's, the kit's when unset, none when empty. */
  protected readonly shownLabel = computed(() => this.label() ?? this.words.copy);
  protected readonly empty = computed(() => !this.text() && !this.source());
  protected readonly buttonClass = computed(() =>
    this.shownLabel() ? 'btn btn-outline btn-primary btn-xs gap-1 nas-btn-ink' : 'btn btn-ghost btn-xs px-1.5',
  );
  protected readonly ariaName = computed(() => {
    if (this.state() === 'copied') return this.words.copied;
    if (this.state() === 'failed') return this.words.failed;
    if (this.shownLabel()) return null;
    return this.words.named(this.name());
  });
  /** The live region's words: said once per outcome, empty at rest. */
  protected readonly said = computed(() => ({ rest: '', copied: this.words.copied, failed: this.words.failed })[this.state()]);

  protected async copy(): Promise<void> {
    const source = this.source();
    const text = this.text();
    if (!source && !text) return;
    try {
      const clipboard = this.view?.navigator.clipboard;
      if (!clipboard) throw new Error('no clipboard here');
      if (source) await this.copyFrom(clipboard, source);
      else await clipboard.writeText(text as string);
      this.say('copied');
    } catch {
      this.say('failed');
    }
  }

  /** The outcome, for the kit's `copiedMs`; then the button rests again. */
  private say(state: CopyState): void {
    this.state.set(state);
    this.clearTimer();
    this.timer = setTimeout(() => this.state.set('rest'), this.kit.behavior.copiedMs);
  }

  /**
   * Fetched text, copied. Where the browser takes a `ClipboardItem` holding a promise, the write starts inside the press, so a
   * browser that ends the press's permission at the first `await` still copies; elsewhere, fetch then write. Nothing fetched,
   * nothing copied: it throws, and the button says it could not copy.
   */
  private async copyFrom(clipboard: Clipboard, source: () => Promise<string | null>): Promise<void> {
    const fetched = source().then((value) => {
      if (!value) throw new Error('nothing to copy');
      return value;
    });
    const Item = (this.view as (Window & { ClipboardItem?: typeof ClipboardItem; Blob: typeof Blob }) | null)?.ClipboardItem;
    if (typeof Item === 'function' && typeof clipboard.write === 'function') {
      const BlobOf = this.view!.Blob;
      await clipboard.write([new Item({ 'text/plain': fetched.then((value) => new BlobOf([value], { type: 'text/plain' })) })]);
      return;
    }
    await clipboard.writeText(await fetched);
  }

  private clearTimer(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}

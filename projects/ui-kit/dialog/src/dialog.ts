import { ChangeDetectionStrategy, Component, ElementRef, booleanAttribute, computed, input, output, viewChild } from '@angular/core';
import { NasAriaIds, NasTestId, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasLiveRegion } from '@naswerks/ui-kit/floating';
import { NasModalBand, type NasHeadingLevel } from '@naswerks/ui-kit/modal-band';
import { DialogState } from './dialog-state';

/** The width of a dialog, from small (`sm`) to extra large (`xl`). */
export type NasDialogSize = 'sm' | 'md' | 'view' | 'lg' | 'xl';

/** The box's width by size: whole literals, so the stylesheet build sees every one. Below `md` every size is a sheet (`touch.css`). */
const SIZE_CLASS: Readonly<Record<NasDialogSize, string>> = {
  sm: 'w-full max-w-md',
  md: 'w-full max-w-lg',
  view: 'w-11/12 max-w-3xl',
  lg: 'w-11/12 max-w-5xl',
  xl: 'w-11/12 max-w-6xl',
};

/**
 * A modal dialog with a heading, scrolling content and buttons.
 *
 * Its header is the modal band: the icon (`[dialog-icon]`), the heading the dialog is named by, what it
 * acts on (`context`), badges (`[dialog-badges]`), its own buttons (`[dialog-header-actions]`) and the close mark. The body
 * scrolls; the act's bar (`[dialog-actions]`) holds the act first, then Cancel.
 *
 * While `busy` (its act runs, and closing would leave it half done) it refuses all three doors: Escape, the backdrop and the close
 * mark, whose tooltip says why (`busyReason`). With `closable` off it refuses the same three for as long as it is open and draws
 * no close mark: the buttons the page puts in it are the only way out. With `closeOnOutsideClick` off it refuses the backdrop
 * alone. It sets nothing on the page's `body`. It carries its own
 * live region, so words the kit says while it is open are read aloud.
 *
 * It opens one way: `open` (read-only), `show()` and `close()`, with the `opened` and `closed` outputs.
 */
@Component({
  selector: 'nas-dialog',
  imports: [NasAriaIds, NasLiveRegion, NasModalBand, NasTestId],
  templateUrl: './dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Closed, the part takes no room: written in a row or a column with a gap, it is no item of it.
  host: { class: 'contents' },
})
export class NasDialog {
  /** The heading. */
  readonly heading = input.required<string>();
  /** Extra text next to the heading. @default null */
  readonly context = input<string | null>(null);
  /** `text` for a name, or `mono` for an ID. @default 'text' */
  readonly contextKind = input<'text' | 'mono'>('text');
  /** The heading level. @default 2 */
  readonly level = input<NasHeadingLevel>(2);
  /** The width. @default 'md' */
  readonly size = input<NasDialogSize>('md');
  /** Keeps the dialog open while you save. @default false */
  readonly busy = input(false, { transform: booleanAttribute });
  /** Why the dialog can't be closed yet. Shown as a tooltip. @default null */
  readonly busyReason = input<string | null>(null);
  /** Whether Escape, a click outside and the close button close the dialog. Turn it off for a dialog the user has to answer: it has no close button, and only your own buttons close it. @default true */
  readonly closable = input(true, { transform: booleanAttribute });
  /** Whether a click outside closes the dialog. Turn it off to keep what the user typed: Escape and the close button still close it. @default true */
  readonly closeOnOutsideClick = input(true, { transform: booleanAttribute });
  /** The test ID. The heading is `{id}-title` and the close button is `{id}-close`. @default null */
  readonly testId = input<string | null>(null);
  /** The dialog opened. */
  readonly opened = output<void>();
  /** The dialog closed. */
  readonly closed = output<void>();

  private readonly state = new DialogState(this.opened, this.closed, () => this.held());
  /** Whether the dialog is open. */
  readonly open = this.state.open;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly words = injectWords('dialog', { close: 'Close', busy: "Please wait. This closes when it's done." });
  protected readonly boxClass = computed(() => SIZE_CLASS[this.size()]);
  protected readonly heldBecause = computed(() => (this.busy() ? (this.busyReason() ?? this.words.busy) : null));
  /** Whether Escape, the backdrop and the close mark are refused now: while busy, and always when it is not closable. */
  protected readonly held = computed(() => this.busy() || !this.closable());

  /** Whether the backdrop is refused now: with the other two, and always when a click outside does not close it. */
  protected readonly backdropHeld = computed(() => this.held() || !this.closeOnOutsideClick());

  /** Opens the dialog. */
  show(): void {
    this.state.show(this.dialog().nativeElement);
  }

  /** Closes the dialog. */
  close(): void {
    this.dialog().nativeElement.close();
  }

  /** The browser's close request (Escape, a phone's back gesture): refused while held. */
  protected onCancel(event: Event): void {
    if (this.held()) event.preventDefault();
  }

  /** The backdrop's press: refused while the backdrop is held. */
  protected onBackdrop(event: Event): void {
    if (this.backdropHeld()) event.preventDefault();
  }

  /** The close mark: held while busy by its own disabled state, and not drawn when the dialog is not closable. */
  protected onDismiss(): void {
    if (!this.held()) this.close();
  }

  /** The dialog's own close event ends it. */
  protected onClosed(): void {
    this.state.onClose(this.dialog().nativeElement);
  }
}

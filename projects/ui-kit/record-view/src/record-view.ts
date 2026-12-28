import { ChangeDetectionStrategy, Component, ElementRef, computed, input, output, viewChild } from '@angular/core';
import { NasAriaIds, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { ɵDialogState as DialogState } from '@naswerks/ui-kit/dialog';
import { NasLiveRegion } from '@naswerks/ui-kit/floating';
import { NasModalBand } from '@naswerks/ui-kit/modal-band';

/**
 * A dialog for viewing the details of a record.
 *
 * Read-only: a View changes nothing. The page draws its sections
 * under its own `@if`, so nothing reads the record until someone opens it.
 *
 * It opens one way: `open` (read-only), `show()` and `close()`, with the `opened` and `closed` outputs. The dialog is named by its
 * heading, and carries its own live region, so words the kit says while it is open are read aloud.
 */
@Component({
  selector: 'nas-record-view',
  templateUrl: './record-view.html',
  imports: [NasAriaIds, NasLiveRegion, NasModalBand, NasTestId],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasRecordView {
  /** The name of the record. */
  readonly heading = input.required<string>();
  /** An ID or a second line next to the name. @default null */
  readonly subheading = input<string | null>(null);
  /** The test ID. The title is `{id}-title`, the close button is `{id}-close` and Close is `{id}-cancel`. @default null */
  readonly testId = input<string | null>(null);
  /** The dialog opened. */
  readonly opened = output<void>();
  /** The dialog closed. */
  readonly closed = output<void>();

  private readonly state = new DialogState(this.opened, this.closed);
  /** Whether the dialog is open. */
  readonly open = this.state.open;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly words = injectWords('dialog', { close: 'Close' });
  protected readonly cancelId = computed(() => testIdOf(this.testId(), 'cancel'));

  /** Opens the dialog. */
  show(): void {
    this.state.show(this.dialog().nativeElement);
  }

  /** Closes the dialog. */
  close(): void {
    this.dialog().nativeElement.close();
  }

  /** The dialog's own close (the close mark, Close, the backdrop, Escape) ends the view. */
  protected onClosed(): void {
    this.state.onClose(this.dialog().nativeElement);
  }
}

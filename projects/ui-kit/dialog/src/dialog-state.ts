import { signal, type OutputEmitterRef } from '@angular/core';
import { ɵinjectLayer as injectLayer, ɵopenDialog as openDialog } from '@naswerks/ui-kit/core';

/**
 * Whether a part's `<dialog>` is open, for the parts drawn on one, each change said once and in order. A browser fires a dialog's
 * `close` in a later task, so a part closed and shown again at once hears the first close while it is open: that close is said as
 * the part opens again, and its late event is dropped. An open dialog is one of the open layers. Made as a field of its part.
 */
export class DialogState {
  private readonly shown = signal(false);
  /** Whether the dialog is open. */
  readonly open = this.shown.asReadonly();
  private readonly layer = injectLayer();

  constructor(
    private readonly opened: OutputEmitterRef<void>,
    private readonly closed: OutputEmitterRef<void>,
    /** Whether the part refuses to close its dialog now. */
    private readonly refuses?: () => boolean,
  ) {}

  /** Opens the dialog, modal or beside the page; one already open stays as it is. */
  show(dialog: HTMLDialogElement, modal = true): void {
    if (dialog.open) return;
    this.end();
    openDialog(dialog, modal);
    this.layer.opened({ kind: modal ? 'modal' : 'beside', panel: dialog, refuses: this.refuses, close: () => dialog.close() });
    this.shown.set(true);
    this.opened.emit();
  }

  /** The dialog's own `close` event. */
  onClose(dialog: HTMLDialogElement): void {
    if (!dialog.open) this.end();
  }

  private end(): void {
    if (!this.shown()) return;
    this.shown.set(false);
    this.layer.closed();
    this.closed.emit();
  }
}

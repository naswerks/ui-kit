import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NasToast } from '@naswerks/ui-kit';

/** Success, error, info and waiting toasts. */
@Component({
  selector: 'nas-example-toast-kinds',
  templateUrl: './toast-kinds.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleToastKinds {
  protected readonly toast = inject(NasToast);

  protected saved(): void {
    this.toast.success('Report saved', { action: { label: 'Undo', run: () => this.toast.info('Undone') }, testId: 'saved' });
  }

  protected failed(): void {
    this.toast.error('The upload failed: the file is too large', { testId: 'failed' });
  }

  protected linked(): void {
    this.toast.info('The export is ready', { link: { label: 'Open', href: '#exports' } });
  }

  protected waiting(): void {
    const id = this.toast.show({ kind: 'waiting', message: 'Importing 0 of 3', stillRunningAfterMs: 8000, testId: 'import' });
    setTimeout(() => this.toast.update(id, { message: 'Importing 2 of 3' }), 1000);
    setTimeout(() => this.toast.update(id, { kind: 'success', message: 'Imported 3 files' }), 2000);
  }
}

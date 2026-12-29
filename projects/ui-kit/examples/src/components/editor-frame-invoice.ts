import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasEditorFrame, type NasFrameSection, type NasSaveState, injectLeaveGuard } from '@naswerks/ui-kit/layouts';

/**
 * An invoice editor: its save state under the title, its sections to jump to with the one in view marked, a leave guard while a
 * change is unsaved.
 */
@Component({
  selector: 'nas-example-editor-frame-invoice',
  imports: [NasEditorFrame],
  templateUrl: './editor-frame-invoice.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleEditorFrameInvoice {
  protected readonly sections: readonly NasFrameSection[] = [
    { id: 'invoice-customer', label: 'Customer' },
    { id: 'invoice-lines', label: 'Lines' },
    { id: 'invoice-notes', label: 'Notes' },
  ];
  protected readonly save = signal<NasSaveState>('saved');
  readonly leaveGuard = injectLeaveGuard(() => this.save() === 'unsaved' || this.save() === 'saving');

  protected changed(): void {
    this.save.set('unsaved');
    setTimeout(() => this.save.set('saving'), 400);
    setTimeout(() => this.save.set('saved'), 1200);
  }
}

import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { NasDialog } from '@naswerks/ui-kit';

/**
 * A dialog for renaming something.
 *
 * Saving holds every door shut until the work is done. */
@Component({
  selector: 'nas-example-dialog-rename',
  imports: [NasDialog],
  templateUrl: './dialog-rename.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleDialogRename {
  protected readonly dialog = viewChild.required(NasDialog);
  protected readonly name = signal('Quarterly report');
  protected readonly saving = signal(false);

  protected save(): void {
    this.saving.set(true);
    setTimeout(() => {
      this.saving.set(false);
      this.dialog().close();
    }, 1200);
  }
}

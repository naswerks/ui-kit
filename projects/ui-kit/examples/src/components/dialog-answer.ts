import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { NasDialog } from '@naswerks/ui-kit';

/** A dialog the user has to answer: it has no close button, and only its own buttons close it. */
@Component({
  selector: 'nas-example-dialog-answer',
  imports: [NasDialog],
  templateUrl: './dialog-answer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleDialogAnswer {
  protected readonly dialog = viewChild.required(NasDialog);
  protected readonly said = signal('');

  protected answer(said: string): void {
    this.said.set(said);
    this.dialog().close();
  }
}

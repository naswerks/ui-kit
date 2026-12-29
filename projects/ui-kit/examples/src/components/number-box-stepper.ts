import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasField } from '@naswerks/ui-kit/forms/field';
import { NasNumberBox } from '@naswerks/ui-kit/forms/number-box';

/** A number input with a button on each side, in a field: a count of guests between 1 and 12. */
@Component({
  selector: 'nas-example-number-box-stepper',
  imports: [NasField, NasNumberBox],
  templateUrl: './number-box-stepper.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleNumberBoxStepper {
  protected readonly guests = signal<number | null>(2);
}

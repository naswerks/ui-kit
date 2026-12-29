import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** One-line fields with the label beside the control, and a longer one with the label above. */
@Component({
  selector: 'nas-example-field-beside',
  imports: [NasField, NasFieldInput],
  templateUrl: './field-beside.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleFieldBeside {}

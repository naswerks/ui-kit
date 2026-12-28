import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** daisyUI's `otp` on one native text input, in a field. */
@Component({
  selector: 'nas-example-class-input-code',
  imports: [NasField, NasFieldInput],
  templateUrl: './class-input-code.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassInputCode {
  protected readonly code = signal('');
}

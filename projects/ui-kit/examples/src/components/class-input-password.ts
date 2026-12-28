import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** A password input with a button that shows what was typed, in a field of a signal form. */
@Component({
  selector: 'nas-example-class-input-password',
  imports: [FormField, NasField, NasFieldInput],
  templateUrl: './class-input-password.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassInputPassword {
  protected readonly shown = signal(false);
  protected readonly model = signal({ password: '' });
  protected readonly signIn = form(
    this.model,
    (path) => {
      required(path.password);
    },
    { name: 'signIn' },
  );
}

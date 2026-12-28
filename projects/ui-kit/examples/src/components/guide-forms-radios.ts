import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** Radio buttons for one question, in one field. */
@Component({
  selector: 'nas-example-guide-forms-radios',
  imports: [FormField, NasField, NasFieldInput],
  templateUrl: './guide-forms-radios.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideFormsRadios {
  protected readonly plans = [
    { id: 'monthly', name: 'Monthly' },
    { id: 'yearly', name: 'Yearly' },
  ];
  protected readonly submitted = signal(false);
  protected readonly model = signal({ plan: '' });
  protected readonly order = form(
    this.model,
    (path) => {
      required(path.plan, { message: 'Choose a plan' });
    },
    { name: 'order' },
  );
}

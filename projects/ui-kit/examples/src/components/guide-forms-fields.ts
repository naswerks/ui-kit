import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, maxLength, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

/** A native input and a select, each in a field. */
@Component({
  selector: 'nas-example-guide-forms-fields',
  imports: [FormField, NasField, NasFieldInput, NasSelect],
  templateUrl: './guide-forms-fields.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideFormsFields {
  protected readonly model = signal({ name: '', country: '' });
  protected readonly profile = form(
    this.model,
    (path) => {
      required(path.name);
      maxLength(path.name, 80);
      required(path.country);
    },
    { name: 'profile' },
  );
  protected readonly countries = [
    { value: 'ie', label: 'Ireland' },
    { value: 'pt', label: 'Portugal' },
  ];
}

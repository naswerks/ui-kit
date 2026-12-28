import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** A toggle and a checkbox, each in a field. */
@Component({
  selector: 'nas-example-guide-forms-checkboxes',
  imports: [FormField, NasField, NasFieldInput],
  templateUrl: './guide-forms-checkboxes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideFormsCheckboxes {
  protected readonly model = signal({ archive: true, terms: false });
  protected readonly settings = form(
    this.model,
    (path) => {
      required(path.terms, { message: 'Accept the terms to go on' });
    },
    { name: 'settings' },
  );
}

import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { FormField, FormRoot, email, form, required } from '@angular/forms/signals';
import { NasDateRange, type NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** A form that moves focus to its first invalid field when a submit fails. */
@Component({
  selector: 'nas-example-guide-forms-first-error',
  imports: [FormField, FormRoot, NasDateRange, NasField, NasFieldInput],
  templateUrl: './guide-forms-first-error.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideFormsFirstError {
  /** The form was submitted and is valid. */
  readonly booked = output<string>();
  protected readonly submitted = signal(false);
  protected readonly model = signal<{ email: string; stay: NasDateRangeValue }>({ email: '', stay: { from: null, to: null } });
  protected readonly booking = form(
    this.model,
    (path) => {
      required(path.email);
      email(path.email);
    },
    {
      name: 'booking',
      submission: {
        action: async (field) => this.booked.emit(field().value().email),
        onInvalid: (field) => field().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );
}

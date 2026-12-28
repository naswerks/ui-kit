import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, FormRoot, form, min, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** A small form: a box with a suffix, a set of radio buttons and a checkbox. A submit goes to the first field that is wrong. */
@Component({
  selector: 'nas-example-field-order',
  imports: [FormField, FormRoot, NasField, NasFieldInput],
  templateUrl: './field-order.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleFieldOrder {
  protected readonly ways = [
    { id: 'standard', name: 'Standard' },
    { id: 'express', name: 'Express' },
  ];
  protected readonly submitted = signal(false);
  protected readonly model = signal<{ weight: number | null; delivery: string; terms: boolean }>({
    weight: null,
    delivery: '',
    terms: false,
  });
  protected readonly order = form(
    this.model,
    (path) => {
      required(path.weight);
      min(path.weight, 1);
      required(path.delivery, { message: 'Choose how it is sent' });
      required(path.terms, { message: 'Accept the terms to order' });
    },
    {
      name: 'order',
      submission: {
        action: async () => undefined,
        onInvalid: (field) => field().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { NasField, NasFieldInput, type NasFieldState } from '@naswerks/ui-kit/forms/field';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

/** A text input and a select in every state. */
@Component({
  selector: 'nas-example-field-states',
  imports: [NasField, NasFieldInput, NasSelect, FormField],
  templateUrl: './field-states.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleFieldStates {
  protected readonly states: readonly NasFieldState[] = ['editable', 'loading', 'preview', 'read-only'];
  protected readonly state = signal<NasFieldState>('editable');
  protected readonly submitted = signal(false);
  protected readonly model = signal({ name: 'Quarterly report', region: '' });
  protected readonly report = form(
    this.model,
    (path) => {
      required(path.name);
      required(path.region);
    },
    { name: 'report' },
  );
  protected readonly regions = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
  ];
}

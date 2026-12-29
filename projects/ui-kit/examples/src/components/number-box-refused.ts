import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NasField } from '@naswerks/ui-kit/forms/field';
import { NasNumberBox, type NasNumberRefusal } from '@naswerks/ui-kit/forms/number-box';

/** What the example says for each reason the input gives. */
const REASONS: Readonly<Record<NasNumberRefusal, string>> = {
  'not-a-number': 'Type digits only.',
  minus: 'The weight cannot be below zero.',
  digits: 'No more than 3 digits before the decimal point.',
  decimals: 'No more than 1 decimal place.',
};

/** A weight of up to three digits and one decimal place. The hint under the input says why the last keystroke was refused. */
@Component({
  selector: 'nas-example-number-box-refused',
  imports: [NasField, NasNumberBox],
  templateUrl: './number-box-refused.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleNumberBoxRefused {
  protected readonly weight = signal<number | null>(72.5);
  protected readonly refusal = signal<NasNumberRefusal | null>(null);
  protected readonly reason = computed(() => {
    const refusal = this.refusal();
    return refusal ? REASONS[refusal] : null;
  });
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasNumberBox } from '@naswerks/ui-kit/forms/number-box';

/** A weight to one decimal place, between 0 and 500, stepped by a half and shown with its unit once the input is left. */
@Component({
  selector: 'nas-example-number-box-decimals',
  imports: [NasNumberBox],
  templateUrl: './number-box-decimals.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleNumberBoxDecimals {
  protected readonly weight = signal<number | null>(72.5);
  protected readonly kilograms = (value: number): string => `${value} kg`;
}

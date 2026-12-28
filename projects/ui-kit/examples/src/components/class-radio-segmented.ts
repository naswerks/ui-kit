import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

/** Native radio buttons with daisyUI's `btn`, joined into one control. */
@Component({
  selector: 'nas-example-class-radio-segmented',
  templateUrl: './class-radio-segmented.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassRadioSegmented {
  protected readonly ranges = [
    { id: 'day', name: 'Day' },
    { id: 'week', name: 'Week' },
    { id: 'month', name: 'Month' },
  ];
  protected readonly picked = signal('week');
}

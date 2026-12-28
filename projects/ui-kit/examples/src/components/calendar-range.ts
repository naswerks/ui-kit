import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasCalendarRange } from '@naswerks/ui-kit/forms/calendar';
import type { NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';

/** A calendar for a start and an end day. */
@Component({
  selector: 'nas-example-calendar-range',
  imports: [NasCalendarRange],
  templateUrl: './calendar-range.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleCalendarRange {
  protected readonly stay = signal<NasDateRangeValue>({ from: '2026-03-09', to: '2026-03-13' });
}

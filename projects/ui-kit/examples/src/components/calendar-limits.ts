import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasCalendar } from '@naswerks/ui-kit/forms/calendar';

/** A calendar with a first and a last day, and no Sundays. */
@Component({
  selector: 'nas-example-calendar-limits',
  imports: [NasCalendar],
  templateUrl: './calendar-limits.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleCalendarLimits {
  protected readonly day = signal<string | null>('2026-03-10');
  /** Closed on Sundays. The day is read in UTC, so it is the same weekday in every time zone. */
  protected readonly closed = (day: string): boolean => new Date(`${day}T00:00Z`).getUTCDay() === 0;
}

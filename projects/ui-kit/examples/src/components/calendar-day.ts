import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasCalendar } from '@naswerks/ui-kit/forms/calendar';

/** A calendar that stays open on the page, with one day picked. */
@Component({
  selector: 'nas-example-calendar-day',
  imports: [NasCalendar],
  templateUrl: './calendar-day.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleCalendarDay {
  protected readonly day = signal<string | null>('2026-03-17');
}

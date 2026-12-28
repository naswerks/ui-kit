import { ChangeDetectionStrategy, Component, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { NAS_UI_KIT } from '@naswerks/ui-kit';
import { NasCalendar } from '@naswerks/ui-kit/forms/calendar';
import { NasPopover } from '@naswerks/ui-kit/forms/popover';

/** A date picker: a button that shows the picked day and opens a calendar, which closes on a pick. */
@Component({
  selector: 'nas-example-calendar-picker',
  imports: [NasCalendar, NasPopover],
  templateUrl: './calendar-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleCalendarPicker {
  private readonly formats = inject(NAS_UI_KIT).formats;
  private readonly injector = inject(Injector);
  private readonly calendar = viewChild(NasCalendar);
  protected readonly day = signal<string | null>('2026-03-17');
  /** The button's text: the picked day, in the format of `provideUiKit`. */
  protected readonly shown = computed(() => {
    const day = this.day();
    return day ? this.formats.day(day) : 'Pick a day';
  });

  /** Moves focus to the picked day once the calendar is on the page. */
  protected focusCalendar(): void {
    afterNextRender(() => this.calendar()?.focus(), { injector: this.injector });
  }
}

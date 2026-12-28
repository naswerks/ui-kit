import { ChangeDetectionStrategy, Component, ElementRef, computed, forwardRef, inject, input, model, viewChild } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { NAS_FIELD_CONTROL, NAS_UI_KIT, NAS_VALUE_CONTROL, type NasValueControl } from '@naswerks/ui-kit/core';
import { NasControlState } from '@naswerks/ui-kit/forms/common';
import { NasCalendarMonth } from './calendar-month';
import { dayOf } from './days';

/**
 * A calendar that stays open on the page, for picking one day.
 *
 * It shows one month, with a button to the month before and the month after. The value is a day as `yyyy-mm-dd`, the form the
 * browser's date input writes, or null. `min` and `max` bound the days that can be picked, and `dayDisabled` returns true for any
 * other day that can't be. The month's and weekdays' names and the first day of the week follow the app's `LOCALE_ID`.
 *
 * The grid of days is one tab stop. The arrow keys move by a day and by a week, Home and End go to the start and end of the week,
 * Page Up and Page Down change the month, with Shift the year, and Enter or Space picks the day. A day that can't be picked says so
 * to screen readers and can still be moved across.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`. A pick is `committed`; a
 * value the program set fires nothing.
 */
@Component({
  selector: 'nas-calendar',
  imports: [NasCalendarMonth],
  templateUrl: './calendar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasCalendar) },
    { provide: NasControlState, useExisting: forwardRef(() => NasCalendar) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasCalendar) },
  ],
})
export class NasCalendar extends NasControlState implements FormValueControl<string | null>, NasValueControl {
  /** The picked day, as `yyyy-mm-dd`, or null. Two-way. */
  readonly value = model<string | null>(null);
  /** The earliest day that can be picked, as `yyyy-mm-dd`. @default undefined */
  readonly min = input<string | undefined>(undefined);
  /** The latest day that can be picked, as `yyyy-mm-dd`. @default undefined */
  readonly max = input<string | undefined>(undefined);
  /** A function that gets a day as `yyyy-mm-dd` and returns true if it can't be picked. @default null */
  readonly dayDisabled = input<((day: string) => boolean) | null>(null);
  /** The month shown, as `yyyy-mm`. Without it, the calendar shows the month of the value, or the current month. Two-way. */
  readonly month = model<string | null>(null);
  /** A name for the calendar, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. The buttons are `{id}-previous` and `{id}-next`, and a day is `{id}-day-{yyyy-mm-dd}`. @default null */
  readonly testId = input<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kit = inject(NAS_UI_KIT);
  private readonly grid = viewChild.required(NasCalendarMonth);
  /** The value as the grid draws it: null for none, and for a text that names no day. */
  protected readonly day = computed(() => dayOf(this.value()));

  /** The day button that holds the tab stop. */
  override focusTarget(): HTMLElement | null {
    return this.grid().focusTarget();
  }

  /** The element that a field's label names. */
  labelTarget(): HTMLElement | null {
    return this.grid().labelTarget();
  }

  /** The picked day in the kit's day format. */
  protected override displayText(): string {
    const day = this.day();
    return day ? this.kit.formats.day(day) : '';
  }

  /** Moves focus to the day that holds the tab stop. */
  focus(options?: FocusOptions): void {
    this.grid().focus(options);
  }

  /** A day picked in the grid is the value, as the user's final choice. */
  protected pick(day: string): void {
    if (!this.changeable() || day === this.day()) return;
    this.value.set(day);
    this.noteChange(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (NasControlState.leaves(this.host, event)) this.noteLeft();
  }

  /** Whether the value can't be changed right now. */
  get valueDisabled(): boolean {
    return !this.changeable();
  }

  /** The days of the shown month that can be picked, as `yyyy-mm-dd`. */
  get choiceWords(): readonly string[] {
    return this.grid().choices();
  }

  /** Picks a day from a text written as `yyyy-mm-dd`. Returns false for any other text, and for a day that can't be picked. */
  writeValueText(text: string): boolean {
    const day = dayOf(text.trim());
    if (!this.changeable() || day === null || day !== text.trim() || !this.grid().takes(day)) return false;
    this.pick(day);
    this.noteTouched();
    return true;
  }
}

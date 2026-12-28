import { ChangeDetectionStrategy, Component, ElementRef, computed, forwardRef, inject, input, model, viewChild } from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { NAS_FIELD_CONTROL, NAS_UI_KIT, NAS_VALUE_CONTROL, type NasValueControl } from '@naswerks/ui-kit/core';
import { NasControlState } from '@naswerks/ui-kit/forms/common';
import type { NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';
import { NasCalendarMonth } from './calendar-month';
import { dayOf } from './days';

/** No range: both ends open. */
const OPEN: NasDateRangeValue = { from: null, to: null };

/** A bound as the control holds it: a day stands for both ends of a range. */
function asBound(bound: unknown): NasDateRangeValue | undefined {
  if (typeof bound === 'string') return bound ? { from: bound, to: bound } : undefined;
  if (bound && typeof bound === 'object' && 'from' in bound) return bound as NasDateRangeValue;
  return undefined;
}

/**
 * A calendar that stays open on the page, for picking a start and an end day.
 *
 * The first click sets the start and the second sets the end. A click on a day before the start, or a click once both are set,
 * starts again from that day. Every day from the start to the end is selected, and the days between are tinted. After the first
 * click, the days up to the pointer or the focus are tinted too. The value has the form `nas-date-range` uses: `from` and `to`,
 * each a day as `yyyy-mm-dd` or null.
 *
 * The month, the limits, the locale and the keys are those of `nas-calendar`.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`. The first click is
 * `typing` and the second, which completes the range, is `committed`; a value the program set fires neither.
 */
@Component({
  selector: 'nas-calendar-range',
  imports: [NasCalendarMonth],
  templateUrl: './calendar-range.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasCalendarRange) },
    { provide: NasControlState, useExisting: forwardRef(() => NasCalendarRange) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasCalendarRange) },
  ],
})
export class NasCalendarRange extends NasControlState implements FormValueControl<NasDateRangeValue>, NasValueControl {
  /** The start and end day, as `yyyy-mm-dd`. Either can be null. Two-way. */
  readonly value = model<NasDateRangeValue>(OPEN);
  /** The earliest day that can be picked, as `yyyy-mm-dd`, or a range written like the value. @default undefined */
  readonly min = input<NasDateRangeValue | undefined, unknown>(undefined, { transform: asBound });
  /** The latest day that can be picked, as `yyyy-mm-dd`, or a range written like the value. @default undefined */
  readonly max = input<NasDateRangeValue | undefined, unknown>(undefined, { transform: asBound });
  /** A function that gets a day as `yyyy-mm-dd` and returns true if it can't be picked. @default null */
  readonly dayDisabled = input<((day: string) => boolean) | null>(null);
  /** The month shown, as `yyyy-mm`. Without it, the calendar shows the month of the start day, or the current month. Two-way. */
  readonly month = model<string | null>(null);
  /** A name for the calendar, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. The buttons are `{id}-previous` and `{id}-next`, and a day is `{id}-day-{yyyy-mm-dd}`. @default null */
  readonly testId = input<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kit = inject(NAS_UI_KIT);
  private readonly grid = viewChild.required(NasCalendarMonth);
  /** The range as the grid draws it: a form may hand the control null, which is an open range. */
  private readonly range = computed(() => this.value() ?? OPEN);
  protected readonly from = computed(() => dayOf(this.range().from));
  protected readonly to = computed(() => dayOf(this.range().to));
  /** The bounds as days: the start of `min` and the end of `max`. */
  protected readonly least = computed(() => dayOf(this.min()?.from));
  protected readonly most = computed(() => dayOf(this.max()?.to));

  /** The day button that holds the tab stop. */
  override focusTarget(): HTMLElement | null {
    return this.grid().focusTarget();
  }

  /** The element that a field's label names. */
  labelTarget(): HTMLElement | null {
    return this.grid().labelTarget();
  }

  /** The range in the kit's day format, an open end left out. */
  protected override displayText(): string {
    const from = this.from();
    const to = this.to();
    const show = (day: string | null) => (day ? this.kit.formats.day(day) : '');
    if (!from && !to) return '';
    return `${show(from)} – ${show(to)}`.trim();
  }

  /** Moves focus to the day that holds the tab stop. */
  focus(options?: FocusOptions): void {
    this.grid().focus(options);
  }

  /**
   * A day picked in the grid: the end of the range, when a start waits for one and the day is not before it; else the start of a new
   * range. The end is the user's final choice.
   */
  protected pick(day: string): void {
    if (!this.changeable()) return;
    const from = this.from();
    const ends = from !== null && this.to() === null && day >= from;
    this.value.set(ends ? { from, to: day } : { from: day, to: null });
    this.noteChange(ends);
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

  /**
   * Sets the range from a text with both days and a `/` between them, each written as `yyyy-mm-dd` or left out. Returns false for
   * any other text, for a day that can't be picked, and for an end before its start.
   */
  writeValueText(text: string): boolean {
    const match = /^\s*([0-9-]*)\s*\/\s*([0-9-]*)\s*$/.exec(text);
    if (!this.changeable() || !match) return false;
    const [from, to] = [match[1] ?? '', match[2] ?? ''].map((end) => (end === '' ? null : end));
    const taken = (end: string | null | undefined): boolean => !end || (dayOf(end) === end && this.grid().takes(end));
    if (!taken(from) || !taken(to) || (!!from && !!to && to < from)) return false;
    this.value.set({ from: from ?? null, to: to ?? null });
    this.noteChange(true);
    this.noteTouched();
    return true;
  }
}

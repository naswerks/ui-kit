import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NasAriaIds, NasGlyph, NasIds, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { addDays, addMonths, dayOf, daysOf, firstDayOf, localeOf, monthNow, monthOf, todayHere, utcOf, weekdayOf } from './days';

/** A day of the shown month, as the grid draws it. */
interface ShownDay {
  /** The day, as `yyyy-mm-dd`. */
  readonly iso: string;
  /** Its number in the month, in the locale's digits. */
  readonly text: string;
  /** Its button's name: the whole date, and which end of a range it is. */
  readonly name: string;
  /** It can't be picked. */
  readonly off: boolean;
  /** It is selected: the picked day, or a day of the picked range. */
  readonly selected: boolean;
  /** It is the picked day or an end of the range, which is filled. */
  readonly edge: boolean;
  /** It lies between the ends of a range, or between a start and the pointer, which is tinted. */
  readonly tint: boolean;
  readonly today: boolean;
  /** It holds the grid's one tab stop. */
  readonly stop: boolean;
  readonly testId: string | null;
}

/** One place in a week: a day of the shown month, or none before its first day and after its last. */
interface Slot<Day> {
  readonly key: string;
  readonly day: Day | null;
}

/** One row of the grid. */
interface Week<Day> {
  readonly key: string;
  readonly slots: readonly Slot<Day>[];
}

/**
 * One month of days in a grid, under a heading with a button to the month on each side. `nas-calendar` and `nas-calendar-range`
 * draw it and hold the value; it holds the shown month, the day the keyboard is on and how each day looks.
 *
 * The month's and the weekdays' names, the digits and the first day of the week are the locale's (`LOCALE_ID`), read through `Intl`
 * in the Gregorian calendar. Today is marked in the browser alone, once the page is drawn: a server's clock is not the browser's.
 *
 * The grid is one tab stop, on the day the keyboard was last on, else the first selected day, else today, else the month's first
 * day that can be picked. The arrows move by a day and by a week (Left and Right the other way round right to left), Home and End go
 * to the week's first and last day, Page Up and Page Down to the same day a month away, with Shift a year away. A move into another
 * month shows it, and focus follows to the day once it is drawn. A day is a button, so Enter and Space pick it as a click does. A
 * day that can't be picked says so (`aria-disabled`) and is still moved across.
 *
 * A day is a cell of the grid too (`gridcell`), so it says itself that it is selected. The day that holds the tab stop is the element
 * a user is on: it says what a form says of the whole calendar, that a day is required and that the value is invalid.
 */
@Component({
  selector: 'nas-calendar-month',
  imports: [NasAriaIds, NasGlyph, NasTestId],
  templateUrl: './calendar-month.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', '(focusout)': 'onFocusOut($event)' },
})
export class NasCalendarMonth {
  /** The month shown, as `yyyy-mm`. Null shows the month of the selected day, or the current month. Two-way. */
  readonly month = model<string | null>(null);
  /** The first selected day, as `yyyy-mm-dd`. @default null */
  readonly from = input<string | null>(null);
  /** The last selected day, as `yyyy-mm-dd`. For one day, the same as `from`. @default null */
  readonly to = input<string | null>(null);
  /** Whether the user picks a start and an end. @default false */
  readonly range = input(false);
  /** The earliest day that can be picked, as `yyyy-mm-dd`. @default null */
  readonly min = input<string | null>(null);
  /** The latest day that can be picked, as `yyyy-mm-dd`. @default null */
  readonly max = input<string | null>(null);
  /** A function that returns true for a day that can't be picked. @default null */
  readonly dayDisabled = input<((day: string) => boolean) | null>(null);
  /** A name for the calendar, for screen readers. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);
  /** Disables the calendar. @default false */
  readonly disabled = input(false);
  /** Makes the calendar read-only. @default false */
  readonly readonly = input(false);
  /** Whether the day that holds the tab stop says the value is invalid. @default false */
  readonly invalid = input(false);
  /** Whether the day that holds the tab stop says a day is required. @default false */
  readonly required = input(false);
  /** Whether the value is being checked. @default false */
  readonly busy = input(false);
  /** The user picked a day, as `yyyy-mm-dd`. */
  readonly picked = output<string>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly injector = inject(Injector);
  private readonly locale = localeOf(inject(LOCALE_ID));
  protected readonly words = injectWords('calendar', {
    previous: 'Previous month',
    next: 'Next month',
    start: (date) => `${date}, start of the range`,
    end: (date) => `${date}, end of the range`,
  });
  private readonly baseId = inject(NasIds).next('nas-calendar');
  protected readonly headingId = `${this.baseId}-heading`;
  private readonly group = viewChild.required<ElementRef<HTMLElement>>('group');

  private readonly monthName = new Intl.DateTimeFormat(this.locale, {
    calendar: 'gregory',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  private readonly dayName = new Intl.DateTimeFormat(this.locale, { calendar: 'gregory', dateStyle: 'full', timeZone: 'UTC' });
  private readonly digits = new Intl.NumberFormat(this.locale, { useGrouping: false });
  /** The first day of the locale's week: 0 for Sunday to 6 for Saturday. */
  private readonly firstDay = firstDayOf(this.locale);
  /** The seven weekdays in the locale's order, each by its short name and its whole one. */
  protected readonly weekdays = this.namedWeekdays();

  /** Today where the browser is. Null on a server, and until the page is drawn. */
  private readonly today = signal<string | null>(null);
  /** The day the keyboard was last on. */
  private readonly cursor = signal<string | null>(null);
  /** The day under the pointer or the focus: a start with no end is tinted up to it. */
  private readonly pointed = signal<string | null>(null);
  /** The month shown where none is given, no day is selected and today is not known yet. */
  private readonly clockMonth = monthNow();
  /** A move into another month waits for its days to be drawn before focus goes to one of them. */
  private refocusing = false;

  constructor() {
    afterNextRender(() => this.today.set(todayHere()));
  }

  /** The selected days, the earlier one first: one day is both ends. */
  private readonly span = computed(() => {
    const from = dayOf(this.from());
    const to = dayOf(this.to());
    const start = from ?? to;
    const end = to ?? from;
    return start !== null && end !== null && end < start ? { start: end, end: start } : { start, end };
  });
  /** The month drawn: the one given, else the first selected day's, else today's. */
  protected readonly shown = computed(
    () => monthOf(this.month()) ?? monthOf(this.span().start) ?? monthOf(this.today()) ?? this.clockMonth,
  );
  protected readonly heading = computed(() => this.monthName.format(utcOf(`${this.shown()}-01`)));
  private readonly days = computed(() => daysOf(this.shown()));
  /** The days of the shown month that can't be picked. */
  private readonly closed = computed(() => new Set(this.days().filter((day) => this.refuses(day))));
  /** The days of the shown month that can be picked, as `yyyy-mm-dd`. */
  readonly choices = computed(() => this.days().filter((day) => !this.closed().has(day)));
  /** Whether the month before holds a day at or after `min`. */
  protected readonly before = computed(() => {
    const last = addDays(`${this.shown()}-01`, -1);
    const min = dayOf(this.min());
    return last !== null && (min === null || last >= min);
  });
  /** Whether the month after holds a day at or before `max`. */
  protected readonly after = computed(() => {
    const first = addMonths(`${this.shown()}-01`, 1);
    const max = dayOf(this.max());
    return first !== null && (max === null || first <= max);
  });
  /**
   * The day that holds the grid's tab stop: the day the keyboard was last on, else the first selected day, else today, each where
   * the shown month has it; else the month's first day that can be picked.
   */
  private readonly active = computed(() => {
    const days = this.days();
    const { start, end } = this.span();
    const wanted = [this.cursor(), start, end, this.today()].find((day) => day !== null && days.includes(day));
    return wanted ?? this.choices()[0] ?? days[0]!;
  });
  /** The days a start with no end is tinted to: from it to the day under the pointer or the focus, when that day is after it. */
  private readonly preview = computed(() => {
    const start = dayOf(this.from());
    const to = this.pointed();
    return this.range() && start !== null && dayOf(this.to()) === null && to !== null && to > start ? { start, end: to } : null;
  });
  /** The shown month in weeks: each day with its number and its name, and an empty place for each slot outside the month. */
  private readonly frame = computed((): readonly Week<{ readonly iso: string; readonly text: string; readonly label: string }>[] => {
    const month = this.shown();
    const days = this.days();
    const lead = (weekdayOf(days[0]!) - this.firstDay + 7) % 7;
    return Array.from({ length: Math.ceil((lead + days.length) / 7) }, (_, week) => ({
      key: `${month}/${week}`,
      slots: Array.from({ length: 7 }, (_, place) => {
        const at = week * 7 + place - lead;
        const iso = at >= 0 && at < days.length ? days[at]! : null;
        return {
          key: iso ?? `${month}/${week}/${place}`,
          day: iso === null ? null : { iso, text: this.digits.format(at + 1), label: this.dayName.format(utcOf(iso)) },
        };
      }),
    }));
  });
  /** The weeks as they are drawn: each day with its state. */
  protected readonly weeks = computed((): readonly Week<ShownDay>[] => {
    const first = dayOf(this.from());
    const last = dayOf(this.to());
    const { start, end } = this.span();
    const tinted = this.preview();
    const closed = this.closed();
    const active = this.active();
    const today = this.today();
    const id = this.testId();
    const ends = this.range();
    return this.frame().map(({ key, slots }) => ({
      key,
      slots: slots.map((slot) => {
        if (slot.day === null) return { key: slot.key, day: null };
        const { iso, text, label } = slot.day;
        const selected = start !== null && end !== null && iso >= start && iso <= end;
        const edge = iso === start || iso === end;
        const within = tinted !== null && iso > tinted.start && iso <= tinted.end;
        let name = label;
        if (ends && iso === first) name = this.words.start(name);
        if (ends && iso === last) name = this.words.end(name);
        return {
          key: slot.key,
          day: {
            iso,
            text,
            name,
            off: closed.has(iso),
            selected,
            edge,
            tint: !edge && (selected || within),
            today: iso === today,
            stop: iso === active,
            testId: testIdOf(id, `day-${iso}`),
          },
        };
      }),
    }));
  });
  protected readonly idOf = (piece: string) => testIdOf(this.testId(), piece);

  /** The day button that holds the grid's tab stop. */
  focusTarget(): HTMLElement | null {
    return this.button(this.active());
  }

  /** The group around the heading, the buttons and the grid. */
  labelTarget(): HTMLElement | null {
    return this.group().nativeElement;
  }

  /** Moves focus to the day that holds the grid's tab stop. */
  focus(options?: FocusOptions): void {
    this.focusTarget()?.focus(options);
  }

  /** Returns whether a day can be picked: not before `min`, not after `max`, and not a day `dayDisabled` returns true for. */
  takes(day: string): boolean {
    return !this.refuses(day);
  }

  private refuses(day: string): boolean {
    const min = dayOf(this.min());
    const max = dayOf(this.max());
    return (min !== null && day < min) || (max !== null && day > max) || !!this.dayDisabled()?.(day);
  }

  private namedWeekdays(): readonly { readonly short: string; readonly long: string }[] {
    const short = new Intl.DateTimeFormat(this.locale, { calendar: 'gregory', weekday: 'short', timeZone: 'UTC' });
    const long = new Intl.DateTimeFormat(this.locale, { calendar: 'gregory', weekday: 'long', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, place) => {
      // The first of January 2023 was a Sunday.
      const at = new Date(Date.UTC(2023, 0, 1 + ((this.firstDay + place) % 7)));
      return { short: short.format(at), long: long.format(at) };
    });
  }

  private button(day: string): HTMLElement | null {
    return this.host.querySelector<HTMLElement>(`[data-day="${day}"]`);
  }

  /** Shows the month before or the month after, as its button does. The tab stop goes to a day of that month. */
  protected page(by: number): void {
    const first = addMonths(`${this.shown()}-01`, by);
    if (first !== null && (by < 0 ? this.before() : this.after())) this.month.set(monthOf(first));
  }

  /** A click on a day, or Enter or Space on it: the day is picked, unless it can't be or the calendar is disabled or read-only. */
  protected pick(day: string): void {
    this.cursor.set(day);
    if (this.disabled() || this.readonly() || this.closed().has(day)) return;
    this.picked.emit(day);
  }

  /** Focus came to a day: the keyboard is on it, and a start with no end is tinted up to it. */
  protected onDayFocus(day: string): void {
    this.cursor.set(day);
    this.pointed.set(day);
  }

  /** The pointer came over a day, or left the grid. */
  protected point(day: string | null): void {
    this.pointed.set(day);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const to = this.reached(event);
    if (to === undefined) return;
    event.preventDefault();
    if (to !== null) this.moveTo(to);
  }

  /** The day a key moves the keyboard to: null where there is no such day, undefined for a key the grid leaves to the browser. */
  private reached(event: KeyboardEvent): string | null | undefined {
    if (event.altKey || event.ctrlKey || event.metaKey) return undefined;
    const at = this.active();
    const rtl = this.view?.getComputedStyle(this.host).direction === 'rtl';
    const place = (weekdayOf(at) - this.firstDay + 7) % 7;
    switch (event.key) {
      case 'ArrowLeft':
        return addDays(at, rtl ? 1 : -1);
      case 'ArrowRight':
        return addDays(at, rtl ? -1 : 1);
      case 'ArrowUp':
        return addDays(at, -7);
      case 'ArrowDown':
        return addDays(at, 7);
      case 'Home':
        return addDays(at, -place);
      case 'End':
        return addDays(at, 6 - place);
      case 'PageUp':
        return addMonths(at, event.shiftKey ? -12 : -1);
      case 'PageDown':
        return addMonths(at, event.shiftKey ? 12 : 1);
      default:
        return undefined;
    }
  }

  /** Moves the keyboard to a day. Its month is shown if another was, and focus goes to the day once it is drawn. */
  private moveTo(day: string): void {
    this.cursor.set(day);
    const month = monthOf(day);
    if (month === this.shown()) {
      this.button(day)?.focus();
      return;
    }
    this.refocusing = true;
    this.month.set(month);
    afterNextRender(
      () => {
        this.refocusing = false;
        this.button(this.active())?.focus();
      },
      { injector: this.injector },
    );
  }

  /**
   * The day that had focus is gone while another month is drawn. Focus has not left the calendar, so nothing above it hears that it
   * did.
   */
  protected onFocusOut(event: FocusEvent): void {
    if (this.refocusing) event.stopPropagation();
  }
}

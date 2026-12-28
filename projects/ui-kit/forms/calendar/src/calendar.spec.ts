import { ChangeDetectionStrategy, Component, LOCALE_ID, signal, type Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import type { NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';
import { NasCalendar } from './calendar';
import { NasCalendarRange } from './calendar-range';

@Component({
  imports: [NasCalendar],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-calendar
      testId="due"
      label="Due date"
      [min]="min()"
      [max]="max()"
      [dayDisabled]="closed()"
      [readonly]="locked()"
      [disabled]="off()"
      [required]="needed()"
      [invalid]="wrong()"
      [touched]="visited()"
      [(month)]="month"
      [(value)]="day"
      (typing)="told.push('typing')"
      (committed)="told.push('committed')"
    />
  `,
})
class Host {
  readonly day = signal<string | null>('2026-03-17');
  readonly month = signal<string | null>(null);
  readonly min = signal<string | undefined>(undefined);
  readonly max = signal<string | undefined>(undefined);
  readonly closed = signal<((day: string) => boolean) | null>(null);
  readonly locked = signal(false);
  readonly off = signal(false);
  readonly needed = signal(false);
  readonly wrong = signal(false);
  readonly visited = signal(false);
  readonly told: string[] = [];
}

@Component({
  imports: [NasCalendarRange],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-calendar-range
      testId="stay"
      label="Stay"
      month="2026-03"
      [min]="min()"
      [max]="max()"
      [(value)]="range"
      (typing)="told.push('typing')"
      (committed)="told.push('committed')"
    />
  `,
})
class RangeHost {
  readonly range = signal<NasDateRangeValue>({ from: null, to: null });
  readonly min = signal<unknown>(undefined);
  readonly max = signal<unknown>(undefined);
  readonly told: string[] = [];
}

/** A calendar under a signal form and one under a reactive form. */
@Component({
  imports: [NasCalendar, FormField, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-calendar testId="signal" month="2026-03" [formField]="f.due" />
    <nas-calendar testId="reactive" month="2026-03" [formControl]="control" />
  `,
})
class InForms {
  readonly model = signal<{ due: string | null }>({ due: null });
  readonly f = form(this.model);
  readonly control = new FormControl<string | null>(null);
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 2; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

/** A key sent to an element; the event says whether the calendar took the key from the browser. */
function keydown(target: Element, key: string, shiftKey = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

/** What a rendered calendar gives a test to read and to use. */
function reads(fixture: ComponentFixture<unknown>) {
  const el = fixture.nativeElement as HTMLElement;
  const day = (iso: string) => el.querySelector<HTMLButtonElement>(`[data-day="${iso}"]`)!;
  return {
    el,
    day,
    heading: () => el.querySelector('[data-part="calendar-heading"]')!.textContent!.trim(),
    grid: () => el.querySelector<HTMLElement>('[data-part="calendar-grid"]')!,
    /** The day that has focus, as `yyyy-mm-dd`. */
    focused: () => document.activeElement?.getAttribute('data-day') ?? null,
    /** The days that hold a tab stop. */
    stops: () => [...el.querySelectorAll('[data-part="calendar-day"][tabindex="0"]')].map((button) => button.getAttribute('data-day')),
    /** The days that say they are selected. */
    selected: () =>
      [...el.querySelectorAll('[data-part="calendar-day"][aria-selected="true"]')].map((button) => button.getAttribute('data-day')),
    press: async (key: string, shiftKey = false) => {
      const event = keydown(document.activeElement!, key, shiftKey);
      await settle(fixture);
      return event;
    },
    click: async (iso: string) => {
      day(iso).click();
      await settle(fixture);
    },
    focus: async (iso: string) => {
      day(iso).focus();
      await settle(fixture);
    },
  };
}

describe('nas-calendar', () => {
  afterEach(() => vi.useRealTimers());

  const render = async (providers: Provider[] = [], before: (host: Host) => void = () => undefined) => {
    TestBed.configureTestingModule({ providers });
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    before(fixture.componentInstance);
    await settle(fixture);
    return {
      fixture,
      host: fixture.componentInstance,
      control: fixture.debugElement.children[0]!.componentInstance as NasCalendar,
      ...reads(fixture),
    };
  };

  /** The clock set to a moment, the timers left as they are. */
  const clockAt = (moment: Date) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(moment);
  };

  it('one month in a grid named by its heading: the weekdays from Sunday where the week starts on one, a button for each day', async () => {
    const { el, day, heading, grid } = await render();
    expect(heading()).toBe('March 2026');
    expect(grid().getAttribute('aria-labelledby')).toContain(el.querySelector('[data-part="calendar-heading"]')!.id);
    expect(el.querySelector('[data-part="calendar"]')!.getAttribute('aria-label')).toBe('Due date');
    const [header, ...rows] = [...el.querySelectorAll('[role="row"]')];
    const headers = [...header!.querySelectorAll('[role="columnheader"]')];
    expect(headers.map((name) => name.textContent?.trim())).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    expect(headers[0]!.getAttribute('aria-label')).toBe('Sunday');
    expect(rows.map((row) => row.querySelectorAll('[role="gridcell"]').length)).toEqual([7, 7, 7, 7, 7]);
    expect([...rows[0]!.querySelectorAll('button')].map((button) => button.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
    ]);
    expect([...rows[4]!.querySelectorAll('[role="gridcell"]')].map((cell) => cell.textContent?.trim() || null)).toEqual([
      '29',
      '30',
      '31',
      null,
      null,
      null,
      null,
    ]);
    expect(day('2026-03-17').getAttribute('aria-label')).toBe('Tuesday, March 17, 2026');
    expect([day('2026-03-17').type, day('2026-03-17').getAttribute('role')], 'a button and a cell of the grid').toEqual([
      'button',
      'gridcell',
    ]);
  });

  it('where the week starts on a Monday the grid starts there, with an empty place for each day before the first', async () => {
    const { el, day } = await render([{ provide: LOCALE_ID, useValue: 'en-GB' }]);
    const [header, ...rows] = [...el.querySelectorAll('[role="row"]')];
    expect([...header!.querySelectorAll('[role="columnheader"]')].map((name) => name.textContent?.trim())).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ]);
    expect(rows.length).toBe(6);
    expect([...rows[0]!.querySelectorAll('[role="gridcell"]')].map((cell) => cell.textContent?.trim() || null)).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
      '1',
    ]);
    expect(day('2026-03-17').getAttribute('aria-label')).toContain('17 March 2026');
  });

  it('the picked day says it is selected, and it alone holds the tab stop', async () => {
    const { el, day, stops, selected } = await render();
    expect(selected()).toEqual(['2026-03-17']);
    expect(day('2026-03-18').getAttribute('aria-selected')).toBe('false');
    expect(stops()).toEqual(['2026-03-17']);
    expect(el.querySelectorAll('[data-part="calendar-day"][tabindex="-1"]').length).toBe(30);
    expect(day('2026-03-17').getAttribute('data-testid')).toBe('due-day-2026-03-17');
  });

  it('a click picks a day: it is the value, committed once; the same day again changes nothing', async () => {
    const { host, click, selected } = await render();
    await click('2026-03-20');
    expect(host.day()).toBe('2026-03-20');
    expect(selected()).toEqual(['2026-03-20']);
    expect(host.told).toEqual(['committed']);
    await click('2026-03-20');
    expect(host.told).toEqual(['committed']);
  });

  it('a day before min, after max or closed says it is disabled, and a click on it picks nothing', async () => {
    const { fixture, host, day, click } = await render();
    host.min.set('2026-03-05');
    host.max.set('2026-03-27');
    host.closed.set((iso) => iso === '2026-03-12');
    await settle(fixture);
    const off = ['2026-03-04', '2026-03-12', '2026-03-28'];
    expect(off.map((iso) => day(iso).getAttribute('aria-disabled'))).toEqual(['true', 'true', 'true']);
    expect(['2026-03-05', '2026-03-27'].map((iso) => day(iso).getAttribute('aria-disabled'))).toEqual([null, null]);
    expect(
      off.map((iso) => day(iso).disabled),
      'still a place the keyboard reaches',
    ).toEqual([false, false, false]);
    for (const iso of off) await click(iso);
    expect(host.day()).toBe('2026-03-17');
    expect(host.told).toEqual([]);
  });

  it('the buttons show the month before and the month after, and each is disabled where its whole month is out of range', async () => {
    const { fixture, host, el, heading } = await render();
    const previous = el.querySelector<HTMLButtonElement>('[data-testid="due-previous"]')!;
    const next = el.querySelector<HTMLButtonElement>('[data-testid="due-next"]')!;
    expect([previous.getAttribute('aria-label'), next.getAttribute('aria-label')]).toEqual(['Previous month', 'Next month']);
    next.click();
    await settle(fixture);
    expect([heading(), host.month()]).toEqual(['April 2026', '2026-04']);
    expect([host.day(), host.told]).toEqual(['2026-03-17', []]);
    host.min.set('2026-03-05');
    host.max.set('2026-04-10');
    await settle(fixture);
    expect([previous.disabled, next.disabled]).toEqual([false, true]);
    previous.click();
    await settle(fixture);
    expect(heading()).toBe('March 2026');
    expect([previous.disabled, next.disabled]).toEqual([true, false]);
  });

  it('the heading is a polite live region, so a screen reader hears the month as it changes', async () => {
    const { el } = await render();
    const heading = el.querySelector('[data-part="calendar-heading"]')!;
    expect([heading.getAttribute('aria-live'), heading.getAttribute('aria-atomic')]).toEqual(['polite', 'true']);
  });

  it('the arrows move by a day and by a week, Home and End go to the ends of the week, and the tab stop follows', async () => {
    const { focus, press, focused, stops, host } = await render();
    await focus('2026-03-17');
    const walk: (string | null)[] = [];
    for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
      await press(key);
      walk.push(focused());
    }
    expect(walk).toEqual(['2026-03-18', '2026-03-17', '2026-03-24', '2026-03-17', '2026-03-15', '2026-03-21']);
    expect(stops()).toEqual(['2026-03-21']);
    expect([host.day(), host.told], 'a move picks nothing').toEqual(['2026-03-17', []]);
  });

  it('Left and Right change places right to left', async () => {
    const { el, focus, press, focused } = await render();
    el.querySelector<HTMLElement>('nas-calendar-month')!.style.direction = 'rtl';
    await focus('2026-03-17');
    await press('ArrowLeft');
    expect(focused()).toBe('2026-03-18');
    await press('ArrowRight');
    await press('ArrowRight');
    expect(focused()).toBe('2026-03-16');
  });

  it('an arrow past the end of the month shows the next month, and focus follows to the day', async () => {
    const { host, focus, press, focused, heading, stops } = await render();
    await focus('2026-03-31');
    await press('ArrowRight');
    expect([heading(), host.month(), focused()]).toEqual(['April 2026', '2026-04', '2026-04-01']);
    expect(stops()).toEqual(['2026-04-01']);
    await press('ArrowUp');
    expect([heading(), focused()]).toEqual(['March 2026', '2026-03-25']);
  });

  it('Page Down and Page Up change the month, and with Shift the year; focus stays on the same day number', async () => {
    const { focus, press, focused, heading } = await render();
    await focus('2026-03-17');
    const walk: [string, string | null][] = [];
    for (const [key, shift] of [
      ['PageDown', false],
      ['PageUp', false],
      ['PageDown', true],
      ['PageUp', true],
    ] as const) {
      await press(key, shift);
      walk.push([heading(), focused()]);
    }
    expect(walk).toEqual([
      ['April 2026', '2026-04-17'],
      ['March 2026', '2026-03-17'],
      ['March 2027', '2027-03-17'],
      ['March 2026', '2026-03-17'],
    ]);
  });

  it('a month with no such day takes focus to its last day', async () => {
    const { focus, press, focused } = await render([], (host) => host.day.set('2026-01-31'));
    await focus('2026-01-31');
    await press('PageDown');
    expect(focused()).toBe('2026-02-28');
  });

  it('a key moves across a day that can not be picked', async () => {
    const { host, day, focus, press, focused } = await render([], (page) => page.closed.set((iso) => iso === '2026-03-18'));
    await focus('2026-03-17');
    await press('ArrowRight');
    expect(focused()).toBe('2026-03-18');
    expect(day('2026-03-18').getAttribute('aria-disabled')).toBe('true');
    await press('ArrowRight');
    expect(focused()).toBe('2026-03-19');
    expect(host.told).toEqual([]);
  });

  it('the keys that move are taken from the browser; Enter and Space are left to the button, whose click picks the day', async () => {
    const { host, focus, press, click } = await render();
    await focus('2026-03-17');
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])
      expect((await press(key)).defaultPrevented, key).toBe(true);
    for (const key of ['Enter', ' ', 'Tab', 'a']) expect((await press(key)).defaultPrevented, key).toBe(false);
    await click('2026-03-19');
    expect([host.day(), host.told]).toEqual(['2026-03-19', ['committed']]);
  });

  it('a day that goes away as another month is drawn is not heard as focus leaving the calendar', async () => {
    const { fixture, control, day, focus, focused } = await render();
    let left = 0;
    control.left.subscribe(() => left++);
    await focus('2026-03-17');
    const gone = day('2026-03-17');
    keydown(gone, 'PageDown');
    // What a browser may fire on the element that has focus as it is taken off the page.
    gone.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    await settle(fixture);
    expect([left, control.active(), focused()]).toEqual([0, true, '2026-04-17']);
    document.activeElement!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(left, 'focus that does leave is heard').toBe(1);
  });

  it('a value the program sets shows its month, takes the tab stop and fires nothing', async () => {
    const { fixture, host, heading, stops, selected } = await render();
    host.day.set('2026-05-04');
    await settle(fixture);
    expect([heading(), selected(), stops()]).toEqual(['May 2026', ['2026-05-04'], ['2026-05-04']]);
    expect(host.told).toEqual([]);
  });

  it('a month the program sets is the one shown, whatever the value', async () => {
    const { fixture, host, heading, stops, selected } = await render();
    host.month.set('2026-07');
    await settle(fixture);
    expect([heading(), selected()]).toEqual(['July 2026', []]);
    expect(stops(), 'the first day of the month').toEqual(['2026-07-01']);
  });

  it('with no value and no month it shows the current month; today is marked and holds the tab stop', async () => {
    clockAt(new Date(2026, 2, 5, 12));
    const { el, heading, stops } = await render([], (host) => host.day.set(null));
    expect(heading()).toBe('March 2026');
    expect(
      [...el.querySelectorAll('[aria-current]')].map((button) => [button.getAttribute('data-day'), button.getAttribute('aria-current')]),
    ).toEqual([['2026-03-05', 'date']]);
    expect(stops()).toEqual(['2026-03-05']);
  });

  it('read-only, a day takes focus and is not picked; disabled, no button can be used', async () => {
    const { fixture, host, el, grid, focus, focused, click } = await render();
    host.locked.set(true);
    await settle(fixture);
    expect(grid().getAttribute('aria-readonly')).toBe('true');
    await focus('2026-03-20');
    expect(focused()).toBe('2026-03-20');
    await click('2026-03-20');
    expect([host.day(), host.told]).toEqual(['2026-03-17', []]);
    host.off.set(true);
    await settle(fixture);
    expect([...el.querySelectorAll('button')].every((button) => button.disabled)).toBe(true);
    expect(grid().getAttribute('aria-disabled')).toBe('true');
  });

  it('the day that holds the tab stop says what a form says of the calendar: a day is required, and the value is invalid', async () => {
    const { fixture, host, day, focus } = await render();
    const says = (iso: string) => [day(iso).getAttribute('aria-required'), day(iso).getAttribute('aria-invalid')];
    expect(says('2026-03-17')).toEqual([null, null]);
    host.needed.set(true);
    host.wrong.set(true);
    await settle(fixture);
    expect(says('2026-03-17'), 'wrong, and nobody has been there').toEqual(['true', null]);
    host.visited.set(true);
    await settle(fixture);
    expect([says('2026-03-17'), says('2026-03-18')]).toEqual([
      ['true', 'true'],
      [null, null],
    ]);
    await focus('2026-03-18');
    expect([says('2026-03-17'), says('2026-03-18')], 'it goes with the tab stop').toEqual([
      [null, null],
      ['true', 'true'],
    ]);
  });

  it('the value door picks a day from a text as a user does; any other text, and a day that can not be picked, are refused', async () => {
    const { fixture, host, control } = await render([], (page) => page.max.set('2026-03-27'));
    expect(['March 20', '2026-02-30', '2026-03-28', ''].map((text) => control.writeValueText(text))).toEqual([false, false, false, false]);
    expect(host.told).toEqual([]);
    expect(control.writeValueText('2026-03-20')).toBe(true);
    await settle(fixture);
    expect([host.day(), host.told]).toEqual(['2026-03-20', ['committed']]);
    expect(control.fieldStatus()).toMatchObject({ touched: true, dirty: true });
    expect(control.valueDisabled).toBe(false);
    host.locked.set(true);
    await settle(fixture);
    expect([control.valueDisabled, control.writeValueText('2026-03-21')]).toEqual([true, false]);
  });

  it('its choices are the days of the shown month that can be picked', async () => {
    const { control } = await render([], (host) => {
      host.min.set('2026-03-29');
      host.closed.set((iso) => iso === '2026-03-30');
    });
    expect(control.choiceWords).toEqual(['2026-03-29', '2026-03-31']);
  });

  it('the day as a record prints it, for a field, and the elements a field names and points to', async () => {
    clockAt(new Date(2026, 5, 15, 12));
    const { el, day, control } = await render();
    expect(control.fieldStatus().displayText).toBe('Mar 17');
    expect(control.focusTarget()).toBe(day('2026-03-17'));
    expect(control.labelTarget()).toBe(el.querySelector('[data-part="calendar"]'));
    control.focus();
    expect(document.activeElement).toBe(day('2026-03-17'));
  });

  it('a pick reaches a signal form and a reactive form', async () => {
    const fixture = TestBed.createComponent(InForms);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const host = fixture.componentInstance;
    const day = (id: string, iso: string) =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`[data-testid="${id}-day-${iso}"]`)!;
    day('signal', '2026-03-10').click();
    day('reactive', '2026-03-11').click();
    await settle(fixture);
    expect([host.model().due, host.control.value]).toEqual(['2026-03-10', '2026-03-11']);
    host.model.set({ due: '2026-03-24' });
    host.control.setValue('2026-03-25');
    await settle(fixture);
    expect([day('signal', '2026-03-24'), day('reactive', '2026-03-25')].map((button) => button.getAttribute('aria-selected'))).toEqual([
      'true',
      'true',
    ]);
  });
});

describe('nas-calendar-range', () => {
  afterEach(() => vi.useRealTimers());

  const render = async (before: (host: RangeHost) => void = () => undefined) => {
    const fixture = TestBed.createComponent(RangeHost);
    document.body.appendChild(fixture.nativeElement);
    before(fixture.componentInstance);
    await settle(fixture);
    const control = fixture.debugElement.children[0]!.componentInstance as NasCalendarRange;
    return { fixture, host: fixture.componentInstance, control, ...reads(fixture) };
  };

  it('the first click sets the start, as typing; the second sets the end, as committed, and every day from one to the other is selected', async () => {
    const { host, day, grid, click, selected } = await render();
    expect(grid().getAttribute('aria-multiselectable')).toBe('true');
    await click('2026-03-09');
    expect(host.range()).toEqual({ from: '2026-03-09', to: null });
    expect([selected(), host.told]).toEqual([['2026-03-09'], ['typing']]);
    await click('2026-03-12');
    expect(host.range()).toEqual({ from: '2026-03-09', to: '2026-03-12' });
    expect(selected()).toEqual(['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12']);
    expect(host.told).toEqual(['typing', 'committed']);
    expect(
      ['2026-03-09', '2026-03-10', '2026-03-12'].map((iso) => day(iso).classList.contains('btn-primary')),
      'the ends are filled',
    ).toEqual([true, false, true]);
    expect(day('2026-03-10').classList.contains('bg-primary/10'), 'the days between are tinted').toBe(true);
  });

  it('a click before the start starts again from that day', async () => {
    const { host, click } = await render();
    await click('2026-03-09');
    await click('2026-03-04');
    expect(host.range()).toEqual({ from: '2026-03-04', to: null });
    expect(host.told).toEqual(['typing', 'typing']);
  });

  it('a click on the start itself ends the range on that one day', async () => {
    const { host, click } = await render();
    await click('2026-03-09');
    await click('2026-03-09');
    expect(host.range()).toEqual({ from: '2026-03-09', to: '2026-03-09' });
    expect(host.told).toEqual(['typing', 'committed']);
  });

  it('a click once both ends are set starts a new range', async () => {
    const { host, click, selected } = await render((page) => page.range.set({ from: '2026-03-09', to: '2026-03-12' }));
    await click('2026-03-20');
    expect(host.range()).toEqual({ from: '2026-03-20', to: null });
    expect(selected()).toEqual(['2026-03-20']);
    expect(host.told).toEqual(['typing']);
  });

  it('after the first click the days up to the pointer, or up to the focus, are tinted, and no day before the start is', async () => {
    const { fixture, el, day, grid, click, focus } = await render();
    const tinted = () => [...el.querySelectorAll('.bg-primary\\/10')].map((button) => button.getAttribute('data-day'));
    await click('2026-03-09');
    day('2026-03-11').dispatchEvent(new MouseEvent('mouseenter'));
    await settle(fixture);
    expect(tinted()).toEqual(['2026-03-10', '2026-03-11']);
    day('2026-03-05').dispatchEvent(new MouseEvent('mouseenter'));
    await settle(fixture);
    expect(tinted()).toEqual([]);
    await focus('2026-03-10');
    expect(tinted()).toEqual(['2026-03-10']);
    grid().dispatchEvent(new MouseEvent('mouseleave'));
    await settle(fixture);
    expect(tinted()).toEqual([]);
  });

  it('the start and the end say which they are in their names', async () => {
    const { day } = await render((host) => host.range.set({ from: '2026-03-09', to: '2026-03-12' }));
    expect(day('2026-03-09').getAttribute('aria-label')).toBe('Monday, March 9, 2026, start of the range');
    expect(day('2026-03-12').getAttribute('aria-label')).toBe('Thursday, March 12, 2026, end of the range');
    expect(day('2026-03-10').getAttribute('aria-label')).toBe('Tuesday, March 10, 2026');
  });

  it('min and max take a day, or a range written like the value', async () => {
    const { fixture, host, day } = await render((page) => {
      page.min.set('2026-03-05');
      page.max.set({ from: '2026-03-20', to: '2026-03-27' });
    });
    const off = () => ['2026-03-04', '2026-03-05', '2026-03-27', '2026-03-28'].map((iso) => day(iso).getAttribute('aria-disabled'));
    expect(off()).toEqual(['true', null, null, 'true']);
    host.min.set({ from: '2026-03-04', to: null });
    await settle(fixture);
    expect(off()).toEqual([null, null, null, 'true']);
  });

  it('the value door takes both days with a slash between them, and refuses an end before its start', async () => {
    const { fixture, host, control } = await render();
    expect(['2026-03-09', '2026-03-12/2026-03-09', '2026-03-09/soon'].map((text) => control.writeValueText(text))).toEqual([
      false,
      false,
      false,
    ]);
    expect(control.writeValueText('2026-03-09/2026-03-12')).toBe(true);
    await settle(fixture);
    expect(host.range()).toEqual({ from: '2026-03-09', to: '2026-03-12' });
    expect(host.told).toEqual(['committed']);
    expect(control.writeValueText('2026-03-20/')).toBe(true);
    expect(host.range()).toEqual({ from: '2026-03-20', to: null });
  });

  it('a range the program sets fires nothing, and prints as a record does', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 15, 12));
    const { fixture, host, control, selected } = await render();
    host.range.set({ from: '2026-03-30', to: '2026-04-02' });
    await settle(fixture);
    expect(selected()).toEqual(['2026-03-30', '2026-03-31']);
    expect(host.told).toEqual([]);
    expect(control.fieldStatus().displayText).toBe('Mar 30 – Apr 2');
  });
});

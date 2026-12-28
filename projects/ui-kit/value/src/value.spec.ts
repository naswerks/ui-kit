import { TestBed } from '@angular/core/testing';
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, type Provider } from '@angular/core';
import { DATE_PIPE_DEFAULT_OPTIONS } from '@angular/common';
import { provideUiKit } from '@naswerks/ui-kit/core';
import { fakeScreen, NAS_DESKTOP, NAS_PHONE, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import { NasValue } from './value';
import { NAS_GENERAL_VALUE_KINDS, provideValueKinds, type NasValueKind } from './value-kinds';

const render = async (kind: NasValueKind, value: string | number, providers: Provider[] = []) => {
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), ...providers] });
  const fixture = TestBed.createComponent(NasValue);
  fixture.componentRef.setInput('kind', kind);
  fixture.componentRef.setInput('value', value);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
};

/** The kinds whose color names a status role: a value takes a brand role, never a status one. */
function statusPainted(colors: Readonly<Record<string, string>>): string[] {
  return Object.entries(colors)
    .filter(([, classes]) => /\b(?:text|badge|bg|border)-(?:info|success|warning|error)\b/.test(classes))
    .map(([kind]) => kind);
}
const colors = Object.fromEntries(Object.entries(NAS_GENERAL_VALUE_KINDS).map(([kind, def]) => [kind, def.color]));

describe('nas-value — the general kinds', () => {
  it('the planted control: a table painting count in the info color is named', () => {
    expect(statusPainted({ ...colors, count: 'nas-text-info' })).toEqual(['count']);
  });

  it('no general kind carries a status color', () => {
    expect(statusPainted(colors)).toEqual([]);
  });

  it('the general kinds are the ten the kit holds, and their colors are the ruled ones', () => {
    expect(colors).toEqual({
      count: 'nas-text-secondary',
      percent: 'nas-text-secondary',
      bytes: 'nas-text-secondary',
      duration: '',
      ms: '',
      microseconds: '',
      date: '',
      day: '',
      id: '',
      text: '',
    });
  });

  it("every kind is the kit's or a host's to register, and day is the kit's", () => {
    // Ten general kinds, and nine a host registers for itself.
    const before = [
      'sheets',
      'count',
      'grade',
      'percent',
      'bytes',
      'reams',
      'pace',
      'yield',
      'fee',
      'aisle',
      'clerk',
      'brand',
      'duration',
      'ms',
      'microseconds',
      'date',
      'day',
      'id',
      'text',
    ];
    const aHosts = ['sheets', 'grade', 'reams', 'pace', 'yield', 'fee', 'aisle', 'clerk', 'brand'];
    for (const kind of before) expect(Object.hasOwn(NAS_GENERAL_VALUE_KINDS, kind) || aHosts.includes(kind), kind).toBe(true);
    for (const kind of aHosts) expect(Object.hasOwn(NAS_GENERAL_VALUE_KINDS, kind), `${kind} is a host's`).toBe(false);
    expect(Object.hasOwn(NAS_GENERAL_VALUE_KINDS, 'day')).toBe(true);
  });

  for (const [kind, value, selector] of [
    ['count', 172, '[data-kind="count"] > span:first-child'],
    ['percent', 0.873, '[data-kind="percent"]'],
    ['bytes', 1_610_612_736, '[data-kind="bytes"]'],
  ] as [NasValueKind, number, string][]) {
    it(`draws ${kind} in its color`, async () => {
      const el = await render(kind, value);
      const painted = el.querySelector(selector);
      expect(painted, `no element matched ${selector}`).not.toBeNull();
      expect(painted!.classList.contains('nas-text-secondary'), kind).toBe(true);
    });
  }

  it('a percent is a fraction as a person reads it, one decimal at most', async () => {
    for (const [value, shown] of [
      [0.873, '87.3%'],
      [0.8734, '87.3%'],
      [1, '100%'],
      [0.5, '50%'],
      [0, '0%'],
    ] as [number, string][]) {
      const el = await render('percent', value);
      expect(el.querySelector('[data-kind="percent"]')?.textContent?.trim(), String(value)).toBe(shown);
      TestBed.resetTestingModule();
    }
  });

  it('an absent value is the muted dash, never a zero', async () => {
    const el = await render('count', '');
    expect(el.textContent?.trim()).toBe('—');
  });
});

describe('nas-value — a count as a person reads it', () => {
  const figure = async (value: string | number) =>
    (await render('count', value)).querySelector('[data-kind="count"] > span:first-child')?.textContent?.trim();

  it('at most two decimals', async () => {
    expect(await figure(3.0333333333333)).toBe('3.03');
  });

  it('the thousands are marked', async () => {
    expect(await figure(12345)).toBe('12,345');
  });

  it('a count written with its sign keeps it ("+1": one more than shown)', async () => {
    expect(await figure('+1')).toBe('+1');
    TestBed.resetTestingModule();
    expect(await figure('+12345')).toBe('+12,345');
  });

  it('a count written as words stays as written', async () => {
    expect(await figure('2 / 10')).toBe('2 / 10');
  });

  it('the thousands are marked by the number format the host provides', async () => {
    const de = new Intl.NumberFormat('de-DE');
    const el = await render('count', 12345.5, provideUiKit({ formats: { number: (n) => de.format(n) } }));
    expect(el.querySelector('[data-kind="count"] > span:first-child')?.textContent?.trim()).toBe('12.345,5');
  });
});

describe('nas-value — what a kind cannot read', () => {
  const shown = async (kind: NasValueKind, value: string | number) => {
    const el = await render(kind, value);
    TestBed.resetTestingModule();
    return el;
  };

  it('text a kind cannot read shows as it is written: no error, no empty cell, no datetime', async () => {
    for (const kind of ['date', 'day', 'percent', 'bytes', 'duration', 'ms', 'microseconds', 'count']) {
      const el = await shown(kind, 'n/a');
      expect(el.textContent?.trim(), kind).toBe('n/a');
      expect(el.querySelector('[datetime]'), kind).toBeNull();
      expect(el.querySelector('[aria-description]'), kind).toBeNull();
    }
  });

  it('a number that is none (0 / 0) is absent: the dash, never a word for it', async () => {
    for (const kind of ['count', 'percent', 'bytes', 'duration', 'date', 'text']) {
      for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
        expect((await shown(kind, value)).textContent?.trim(), `${kind} of ${value}`).toBe('—');
      }
    }
  });

  it("every kind writes its figure in the host's number format", async () => {
    const de = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
    const words: Record<string, string | undefined> = {};
    for (const [kind, value] of [
      ['count', 1234.5],
      ['percent', 0.873],
      ['bytes', 1_610_612_736],
      ['ms', 1234],
      ['microseconds', 1234],
      ['duration', 2400],
    ] as const) {
      const el = await render(kind, value, provideUiKit({ formats: { number: (n) => de.format(n) } }));
      words[kind] = el.textContent?.trim();
      TestBed.resetTestingModule();
    }
    expect(words).toEqual({ count: '1.234,5', percent: '87,3%', bytes: '1,5 GiB', ms: '1,2 s', microseconds: '1,2 ms', duration: '2,4s' });
  });

  it("every unit word is the host's to replace, a long duration's description among them", async () => {
    const french = provideUiKit({
      words: {
        units: { percent: ' %', gibibytes: 'Gio', minutes: 'min', hours: ' h' },
        value: { duration: (hours, minutes, seconds) => `${hours} heures ${minutes} minutes ${seconds} secondes` },
      },
    });
    expect((await render('percent', 0.873, french)).textContent?.trim()).toBe('87.3 %');
    TestBed.resetTestingModule();
    expect((await render('bytes', 1_610_612_736, french)).textContent?.trim()).toBe('1.5 Gio');
    TestBed.resetTestingModule();
    const duration = await render('duration', 59_521_000, french);
    expect(duration.textContent?.trim()).toBe('16 h 32min');
    expect(duration.querySelector('[data-kind]')?.getAttribute('aria-description')).toBe('16 heures 32 minutes 1 secondes');
  });
});

@Component({
  imports: [NasValue],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-value title="The order's own id" value="4127" />`,
})
class TitledHost {}

describe('nas-value — a title written as an attribute', () => {
  it('is its input alone, never a native tooltip over the part', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(TitledHost);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('nas-value')?.hasAttribute('title')).toBe(false);
  });
});

describe('nas-value — an age is measured when it is needed', () => {
  afterEach(() => vi.useRealTimers());

  const dated = async (value: string | number) => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(NasValue);
    fixture.componentRef.setInput('kind', 'date');
    const show = async (next: string | number) => {
      fixture.componentRef.setInput('value', next);
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await show(value);
    const time = () => (fixture.nativeElement as HTMLElement).querySelector('time')!;
    return { fixture, show, time, age: () => time().getAttribute('aria-description') };
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-02T10:00:00Z'));
  });

  it('a value that arrives later is measured from then, not from the first one', async () => {
    const { show, age } = await dated('2026-11-02T09:55:00Z');
    expect(age()).toBe('5m ago');
    vi.setSystemTime(new Date('2026-11-02T12:00:00Z'));
    await show('2026-11-02T11:00:00Z');
    expect(age()).toBe('1h ago');
  });

  it('a pointer or focus that comes to it measures it again', async () => {
    const { fixture, time, age } = await dated('2026-11-02T09:55:00Z');
    for (const [now, event, said] of [
      ['2026-11-02T12:00:00Z', 'pointerenter', '2h ago'],
      ['2026-11-02T13:00:00Z', 'focusin', '3h ago'],
    ] as const) {
      vi.setSystemTime(new Date(now));
      time().dispatchEvent(new Event(event, { bubbles: event === 'focusin' }));
      fixture.detectChanges();
      expect(age(), event).toBe(said);
    }
  });

  it('milliseconds have an age as an ISO string has; a moment in the future has none', async () => {
    const { show, age } = await dated(Date.parse('2026-11-02T09:55:00Z'));
    expect(age()).toBe('5m ago');
    await show('2026-11-03T10:00:00Z');
    expect(age(), 'tomorrow').toBeNull();
  });

  it('a day, and a time written with no zone, are their own datetime', async () => {
    const { time, show } = await dated('2026-11-02');
    expect(time().getAttribute('datetime')).toBe('2026-11-02');
    await show('2026-11-02T10:00');
    expect(time().getAttribute('datetime')).toBe('2026-11-02T10:00');
  });
});

describe("nas-value — the kinds' registry", () => {
  it('a kind the registry does not hold draws as text', async () => {
    const el = await render('nonsense', 'as written');
    expect(el.querySelector('[data-kind]')?.getAttribute('data-kind')).toBe('text');
    expect(el.textContent?.trim()).toBe('as written');
  });

  it("a host registers a kind of its own, and it draws in that kind's treatment", async () => {
    const el = await render(
      'price',
      4.5,
      provideValueKinds({
        price: { color: 'text-accent', format: (value) => `${value} credits`, look: { box: 'font-semibold text-accent' } },
      }),
    );
    const price = el.querySelector('[data-kind="price"]');
    expect(price?.textContent?.trim()).toBe('4.5 credits');
    expect(price?.classList.contains('text-accent')).toBe(true);
  });

  it('CONTROL — the same kind unregistered draws as text', async () => {
    const el = await render('price', 4.5);
    expect(el.querySelector('[data-kind]')?.getAttribute('data-kind')).toBe('text');
  });

  it("a host's kind of a general kind's name replaces it", async () => {
    const el = await render('id', 7, provideValueKinds({ id: { color: '', format: (value) => `No. ${value}`, look: { box: '' } } }));
    expect(el.textContent?.trim()).toBe('No. 7');
  });
});

describe('nas-value — the exact form is the description', () => {
  let screen: NasFakeScreen | null = null;
  afterEach(() => {
    screen?.restore();
    screen = null;
  });
  const valueOf = (el: HTMLElement) => el.querySelector('[data-kind]') as HTMLElement;
  const described = (el: HTMLElement) => valueOf(el).getAttribute('aria-description');

  it('a duration shown in hours and minutes is described to the second; one under an hour has none', async () => {
    expect(described(await render('duration', 59_521_000))).toBe('16 hours 32 minutes 1 second');
    TestBed.resetTestingModule();
    expect(described(await render('duration', 199_000)), '3m 19s is whole').toBeNull();
  });

  for (const [shape, name] of [
    [NAS_DESKTOP, 'a mouse'],
    [NAS_PHONE, 'a touch screen'],
  ] as const) {
    it(`a date is a <time> with its datetime, described by its age once, on ${name}; its hover kept`, async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date('2026-11-02T10:05:00Z'));
      try {
        screen = fakeScreen(shape);
        const el = await render('date', '2026-11-02T10:00:00Z', [{ provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: 'UTC' } }]);
        const time = el.querySelector('time[data-kind="date"]') as HTMLElement;
        expect(time.getAttribute('datetime')).toBe('2026-11-02T10:00:00.000Z');
        expect(time.textContent?.trim()).toMatch(/^11\/2\/26, 10:00\sAM$/);
        expect(time.getAttribute('aria-description')).toBe('5m ago');
        expect(el.querySelectorAll('[aria-description]').length, 'one description').toBe(1);
        expect(time.hasAttribute('title'), 'no title on either pointer: the age is the description, and a bubble on a mouse').toBe(false);
      } finally {
        vi.useRealTimers();
      }
    });
  }

  it('a day is described by its whole moment and its age, as its hover reads', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));
    try {
      const el = await render('day', '2026-11-14T17:56:00Z', [{ provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: 'UTC' } }]);
      const time = el.querySelector('time[data-kind="day"]') as HTMLElement;
      expect(time.textContent?.trim()).toBe('Nov 14');
      expect(time.getAttribute('aria-description')).toMatch(/^11\/14\/26, 5:56\sPM · 2d ago$/);
      expect(time.hasAttribute('title'), 'its hover is the bubble, with the same words').toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('a day in another year carries its year', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-17T12:00:00Z'));
    try {
      const el = await render('day', '2025-11-14T17:56:00Z', [{ provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: 'UTC' } }]);
      expect(el.querySelector('time')?.textContent?.trim()).toBe('Nov 14, 2025');
    } finally {
      vi.useRealTimers();
    }
  });

  it('CONTROL — a kind that shows its value whole carries no description of its own', async () => {
    for (const [kind, value] of [
      ['count', 172],
      ['id', 7],
      ['bytes', 1024],
    ] as [NasValueKind, string | number][]) {
      expect(described(await render(kind, value)), kind).toBeNull();
      TestBed.resetTestingModule();
    }
  });
});

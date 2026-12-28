import { DATE_PIPE_DEFAULT_OPTIONS } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { NasDateRange, type NasDateRangePreset, type NasDateRangeValue } from './date-range';

const PRESETS: NasDateRangePreset[] = [{ id: 'june', label: 'June', range: () => ({ from: '2026-06-01', to: '2026-06-30' }) }];

@Component({
  imports: [NasDateRange],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-date-range
      testId="period"
      min="2026-01-01"
      max="2026-12-31"
      label="Reported in"
      [presets]="presets"
      [time]="time()"
      [(value)]="range"
      (typing)="told.push('typing')"
      (committed)="told.push('committed')"
    />
  `,
})
class Host {
  readonly presets = PRESETS;
  readonly time = signal(false);
  readonly range = signal<NasDateRangeValue>({ from: '2026-03-01', to: null });
  readonly told: string[] = [];
}

/** A range under a signal form and one under a reactive form. */
@Component({
  imports: [NasDateRange, FormField, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-date-range testId="signal" [formField]="f.period" /><nas-date-range testId="reactive" [formControl]="control" />`,
})
class InForms {
  readonly model = signal<{ period: NasDateRangeValue }>({ period: { from: '2026-03-01', to: null } });
  readonly f = form(this.model);
  readonly control = new FormControl<NasDateRangeValue>({ from: '2026-03-01', to: null }, { nonNullable: true });
}

/** Puts a box in the state the browser does while a date is half typed: no value, and a validity that says there is input. */
function halfType(box: HTMLInputElement, bad = true) {
  if (bad) box.value = '';
  Object.defineProperty(box, 'validity', { configurable: true, value: { badInput: bad, valid: !bad } });
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('nas-date-range', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = (end: string) => el.querySelector<HTMLInputElement>(`[data-testid="period-${end}"]`)!;
    return { fixture, host: fixture.componentInstance, el, box };
  };

  it("two of the browser's date boxes, From and To, each labeled, bounded by min and max; an open end is empty", async () => {
    const { el, box } = await render();
    expect([box('from').type, box('from').value, box('to').value]).toEqual(['date', '2026-03-01', '']);
    expect(el.querySelector(`label[for="${box('from').id}"]`)?.textContent?.trim()).toBe('From');
    expect(el.querySelector(`label[for="${box('to').id}"]`)?.textContent?.trim()).toBe('To');
    expect([box('to').getAttribute('min'), box('to').getAttribute('max')]).toEqual(['2026-01-01', '2026-12-31']);
  });

  it('with a time, each box takes one, and the bounds reach the first and last minute of their days', async () => {
    const { fixture, host, box } = await render();
    host.time.set(true);
    await settle(fixture);
    expect([box('from').type, box('from').getAttribute('min'), box('from').getAttribute('max')]).toEqual([
      'datetime-local',
      '2026-01-01T00:00',
      '2026-12-31T23:59',
    ]);
  });

  it('a date typed into a box is typing; the box settling on it is committed', async () => {
    const { fixture, host, box } = await render();
    box('to').value = '2026-03-31';
    box('to').dispatchEvent(new Event('input', { bubbles: true }));
    await settle(fixture);
    box('to').dispatchEvent(new Event('change', { bubbles: true }));
    await settle(fixture);
    expect(host.range()).toEqual({ from: '2026-03-01', to: '2026-03-31' });
    expect(host.told).toEqual(['typing', 'committed']);
  });

  it('To before From is flagged on To: invalid, and described by the words that say why', async () => {
    const { fixture, host, el, box } = await render();
    host.range.set({ from: '2026-05-10', to: '2026-05-01' });
    await settle(fixture);
    const order = el.querySelector('[data-part="date-range-order"]');
    expect(order?.textContent?.trim(), 'the words that say why').toBe('To is before From');
    expect(box('to').getAttribute('aria-invalid')).toBe('true');
    expect(box('to').getAttribute('aria-describedby')).toContain(order?.id);
    expect(box('from').getAttribute('aria-invalid')).toBeNull();
  });

  it('a preset sets its whole range as a final choice', async () => {
    const { fixture, host, el } = await render();
    el.querySelector<HTMLButtonElement>('[data-testid="period-preset-june"]')!.click();
    await settle(fixture);
    expect(host.range()).toEqual({ from: '2026-06-01', to: '2026-06-30' });
    expect(host.told).toEqual(['committed']);
  });

  it('a value the program set fires nothing', async () => {
    const { fixture, host, box } = await render();
    host.range.set({ from: '2026-02-01', to: '2026-02-02' });
    await settle(fixture);
    expect(box('to').value).toBe('2026-02-02');
    expect(host.told).toEqual([]);
  });

  it('the range as a record prints it, for a field frame', async () => {
    const { fixture } = await render();
    const control = fixture.debugElement.children[0]!.componentInstance as NasDateRange;
    expect(control.fieldStatus().displayText).toBe('Mar 1 –');
  });

  it('a range with times is printed at the hours its boxes show, in whatever time zone the application writes', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: '+1400' } }] });
    const { fixture, host, box } = await render();
    host.time.set(true);
    host.range.set({ from: '2026-04-02T10:00', to: '2026-04-02T17:30' });
    await settle(fixture);
    expect([box('from').value, box('to').value]).toEqual(['2026-04-02T10:00', '2026-04-02T17:30']);
    const control = fixture.debugElement.children[0]!.componentInstance as NasDateRange;
    expect(control.fieldStatus().displayText.replace(/\s/g, ' ')).toBe('4/2/26, 10:00 AM – 4/2/26, 5:30 PM');
  });

  it('the group takes a name of its own', async () => {
    const { el } = await render();
    expect(el.querySelector('[data-part="date-range"]')!.getAttribute('aria-label')).toBe('Reported in');
  });

  it('a date retyped part by part keeps the range until it is whole, and nothing is reported', async () => {
    const { fixture, host, box } = await render();
    const from = box('from');
    from.focus();
    halfType(from);
    const written = vi.spyOn(from, 'value', 'set');
    for (const name of ['input', 'change']) from.dispatchEvent(new Event(name, { bubbles: true }));
    await settle(fixture);
    expect(host.range()).toEqual({ from: '2026-03-01', to: null });
    expect(host.told).toEqual([]);
    expect(written, 'what is typed so far is left in the box').not.toHaveBeenCalled();
    expect(from.getAttribute('aria-invalid'), 'still typing').toBeNull();
    written.mockRestore();
    halfType(from, false);
    from.value = '2026-04-01';
    for (const name of ['input', 'change']) from.dispatchEvent(new Event(name, { bubbles: true }));
    await settle(fixture);
    expect(host.range()).toEqual({ from: '2026-04-01', to: null });
    expect(host.told).toEqual(['typing', 'committed']);
  });

  it('left half typed, the box and only that box says it is invalid; whole again, neither does', async () => {
    const { fixture, box } = await render();
    // A date half typed into an empty box changes no value: the browser fires no input event for it.
    box('to').focus();
    halfType(box('to'));
    box('to').dispatchEvent(new FocusEvent('blur'));
    box('to').dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    await settle(fixture);
    expect([box('from').getAttribute('aria-invalid'), box('to').getAttribute('aria-invalid')]).toEqual([null, 'true']);
    halfType(box('to'), false);
    box('to').dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
    await settle(fixture);
    expect(box('to').getAttribute('aria-invalid')).toBeNull();
  });

  it('the other end can be set while one is half typed, and keeps it so', async () => {
    const { fixture, host, box } = await render();
    halfType(box('from'));
    box('from').dispatchEvent(new Event('input', { bubbles: true }));
    box('to').value = '2026-03-31';
    box('to').dispatchEvent(new Event('change', { bubbles: true }));
    await settle(fixture);
    expect(host.range()).toEqual({ from: '2026-03-01', to: '2026-03-31' });
    const control = fixture.debugElement.children[0]!.componentInstance as NasDateRange;
    expect(control.fieldStatus()).toMatchObject({ invalid: true, dirty: true, errors: [{ kind: 'parse' }] });
  });

  it('a range the program sets, or a preset, replaces what is half typed', async () => {
    const { fixture, host, el, box } = await render();
    const from = box('from');
    const written = vi.spyOn(from, 'value', 'set');
    halfType(from);
    from.dispatchEvent(new Event('input', { bubbles: true }));
    await settle(fixture);
    written.mockClear();
    host.range.set({ from: '2026-03-01', to: '2026-03-02' });
    await settle(fixture);
    expect(written).toHaveBeenLastCalledWith('2026-03-01');
    el.querySelector<HTMLButtonElement>('[data-testid="period-preset-june"]')!.click();
    await settle(fixture);
    expect(host.range()).toEqual({ from: '2026-06-01', to: '2026-06-30' });
    written.mockRestore();
  });

  it('a form hears a half-typed date as an error, and its reset clears the box', async () => {
    const fixture = TestBed.createComponent(InForms);
    await settle(fixture);
    const host = fixture.componentInstance;
    const box = (id: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`[data-testid="${id}-from"]`)!;
    for (const id of ['signal', 'reactive']) {
      halfType(box(id));
      box(id).dispatchEvent(new Event('input', { bubbles: true }));
    }
    await settle(fixture);
    expect(host.f().valid(), 'a signal form').toBe(false);
    expect(
      host.f
        .period()
        .errors()
        .map((error) => error.kind),
    ).toEqual(['parse']);
    expect(host.control.errors, 'a reactive form').toHaveProperty('parse');
    host.f().reset();
    host.control.reset();
    await settle(fixture);
    expect([host.f().valid(), host.control.valid]).toEqual([true, true]);
    expect([box('signal').value, box('reactive').value]).toEqual(['2026-03-01', '2026-03-01']);
  });
});

import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NAS_KEY, pressKey } from '@naswerks/ui-kit/testing';
import { NasMultiSelect } from './multi-select';

/** GuestEditor is LOCKED: held through a group — picked and disabled, with its reason. */
const ROLES: NasOption<string>[] = [
  { value: 'Admin', label: 'Admin' },
  { value: 'GuestEditor', label: 'GuestEditor', disabled: true, disabledReason: 'from group Team' },
  { value: 'Auditor', label: 'Auditor' },
  { value: 'Billing', label: 'Billing' },
];

/** Settles a render, the engine's deferred popup and the overlay it opens included. */
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('NasMultiSelect (pick several)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  async function render(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(NasMultiSelect);
    fixture.componentRef.setInput('options', ROLES);
    fixture.componentRef.setInput('label', 'Roles');
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    const changes: (readonly string[])[] = [];
    fixture.componentInstance.value.subscribe((v) => changes.push(v));
    await settle(fixture);
    const trigger = (fixture.nativeElement as HTMLElement).querySelector('[data-part="multi-select-trigger"]') as HTMLButtonElement;
    trigger.focus();
    return { fixture, trigger, changes };
  }

  const list = () => document.querySelector('[data-part="multi-select-list"]') as HTMLElement | null;
  const rows = () => [...(list()?.querySelectorAll('nas-option-row') ?? [])] as HTMLElement[];
  const active = (trigger: HTMLElement) => document.getElementById(trigger.getAttribute('aria-activedescendant') ?? '');
  const removes = (within: Element) => [...within.querySelectorAll<HTMLElement>('[data-part="multi-select-remove"]')];

  it('the trigger is a field of chips: the picks, and a locked choice outlined with its reason', async () => {
    const { trigger } = await render({ value: ['Admin', 'GuestEditor'] });
    expect(trigger.classList.contains('input')).toBe(true);
    expect(trigger.getAttribute('role'), "the engine's multiselect: the trigger is a combobox").toBe('combobox');
    const chips = [...trigger.querySelectorAll('.badge')];
    expect(chips.map((c) => c.textContent?.trim())).toEqual(['Admin', 'GuestEditor']);
    expect(chips[1].classList.contains('badge-outline')).toBe(true);
    expect(chips[1].getAttribute('aria-description')).toBe('from group Team');
  });

  it('the placeholder is on the muted rung, never a fainter opacity', async () => {
    const { trigger } = await render({ value: [], placeholder: 'No access' });
    const words = trigger.querySelector('[data-part="placeholder"]')!;
    expect(words.textContent?.trim()).toBe('No access');
    expect(words.classList.contains('text-base-content/70')).toBe(true);
  });

  it('opens the shared list with a checkbox per row; a locked row is ticked and says why', async () => {
    const { fixture, trigger } = await render({ value: ['Admin', 'GuestEditor'] });
    trigger.click();
    await settle(fixture);
    expect(list()?.getAttribute('aria-multiselectable')).toBe('true');
    expect(trigger.getAttribute('aria-controls')).toBe(list()!.id);
    const ticks = rows().map((r) => (r.querySelector('input[type="checkbox"]') as HTMLInputElement).checked);
    expect(ticks).toEqual([true, true, false, false]);
    expect(rows()[1].getAttribute('aria-disabled')).toBe('true');
    expect(rows()[1].getAttribute('aria-selected')).toBe('true');
    expect(rows()[1].textContent).toContain('from group Team');
  });

  it("a click ticks without closing, in the options' order; a locked row never toggles, and stays in the value", async () => {
    const { fixture, trigger, changes } = await render({ value: ['Admin', 'GuestEditor'] });
    trigger.click();
    await settle(fixture);
    rows()[3].click();
    await settle(fixture);
    rows()[2].click();
    await settle(fixture);
    expect(changes).toEqual([
      ['Admin', 'GuestEditor', 'Billing'],
      ['Admin', 'GuestEditor', 'Auditor', 'Billing'],
    ]);
    expect(list(), 'it stays open while you pick').not.toBeNull();
    expect(document.activeElement, 'and focus stays on the trigger').toBe(trigger);

    rows()[1].click();
    await settle(fixture);
    expect(changes.length, 'the locked row does nothing').toBe(2);
  });

  it('the keyboard: Arrow Down opens on the first ticked row, the arrows move, Space ticks, Escape closes', async () => {
    const { fixture, trigger, changes } = await render({ value: ['GuestEditor'] });
    pressKey(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(list()).not.toBeNull();
    expect(active(trigger), 'the locked row is the only one ticked').toBe(rows()[1]);
    pressKey(trigger, ' ', NAS_KEY.space);
    await settle(fixture);
    expect(changes, 'a locked row does not toggle').toEqual([]);
    pressKey(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    pressKey(trigger, ' ', NAS_KEY.space);
    await settle(fixture);
    expect(changes).toEqual([['GuestEditor', 'Auditor']]);
    pressKey(trigger, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(changes.at(-1), 'Enter ticks too, the list still open').toEqual(['GuestEditor']);
    expect(list()).not.toBeNull();
    pressKey(trigger, 'Escape', NAS_KEY.escape);
    await settle(fixture);
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("the trigger's name says what is picked; Tab closes the list at once with focus on the trigger", async () => {
    const { fixture, trigger } = await render({ value: ['Admin', 'GuestEditor'] });
    expect(trigger.getAttribute('aria-label')).toBe('Roles: Admin, GuestEditor');
    trigger.click();
    await settle(fixture);
    pressKey(trigger, 'Tab', NAS_KEY.tab);
    expect(list(), 'gone in the same task').toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('disabled: nothing opens', async () => {
    const { fixture, trigger } = await render({ value: ['Admin'], disabled: true });
    expect(trigger.disabled).toBe(true);
    trigger.click();
    pressKey(trigger, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    expect(list()).toBeNull();
  });

  it('open is read-only state, told by opened and closed', async () => {
    const { fixture, trigger } = await render({ value: [] });
    const told: string[] = [];
    fixture.componentInstance.opened.subscribe(() => told.push('opened'));
    fixture.componentInstance.closed.subscribe(() => told.push('closed'));
    pressKey(trigger, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    expect(fixture.componentInstance.open()).toBe(true);
    pressKey(trigger, 'Escape', NAS_KEY.escape);
    await settle(fixture);
    expect(fixture.componentInstance.open()).toBe(false);
    expect(told).toEqual(['opened', 'closed']);
  });

  it('the value door toggles one option by key or label, as a click does; never a locked one', async () => {
    const { fixture, changes } = await render({ value: ['Admin', 'GuestEditor'] });
    const multi = fixture.componentInstance;
    expect(multi.writeValueText('Billing')).toBe(true);
    expect(multi.writeValueText('Admin'), 'by label: Admin is picked, so it comes off').toBe(true);
    expect(multi.writeValueText('GuestEditor'), 'locked').toBe(false);
    expect(multi.writeValueText('Nobody')).toBe(false);
    expect(changes).toEqual([
      ['Admin', 'GuestEditor', 'Billing'],
      ['GuestEditor', 'Billing'],
    ]);
    expect(multi.choiceWords).toEqual(['Admin', 'Auditor', 'Billing']);
  });

  it('a stored value that is no longer an option stays in the value, shows on the trigger with its mark, and a tick elsewhere keeps it', async () => {
    const { fixture, trigger, changes } = await render({ value: ['Admin', 'Retired'] });
    const flagged = trigger.querySelector('[data-part="multi-select-stale"]');
    expect(flagged?.textContent?.trim()).toBe('Retired');
    expect(flagged?.querySelector('nas-glyph[data-glyph="warning"]')).not.toBeNull();
    expect(trigger.getAttribute('aria-label')).toBe('Roles: Retired (No longer available), Admin');
    expect(fixture.componentInstance.fieldStatus().displayText, "a field frame's plain text").toBe('Retired, Admin');
    trigger.click();
    await settle(fixture);
    rows()
      .find((r) => r.textContent?.includes('Billing'))!
      .click();
    await settle(fixture);
    expect(changes).toEqual([['Retired', 'Admin', 'Billing']]);
  });

  it('a value that is no longer an option is a ticked row that says so, first in the list, and a press removes it', async () => {
    const { fixture, trigger, changes } = await render({ value: ['Admin', 'Retired'] });
    trigger.click();
    await settle(fixture);
    const row = rows()[0]!;
    expect(row.querySelector('[data-part="option-label"]')?.textContent?.trim()).toBe('Retired');
    expect(row.querySelector('[data-part="option-note"]')?.textContent?.trim()).toBe('No longer available');
    expect(row.getAttribute('aria-selected')).toBe('true');
    row.click();
    await settle(fixture);
    expect(changes).toEqual([['Admin']]);
    expect(trigger.querySelector('[data-part="multi-select-stale"]')).toBeNull();
    expect(rows().length, 'its row is gone').toBe(ROLES.length);
  });

  it('a press gives the trigger focus where the browser gives a pressed button none', async () => {
    const { fixture, trigger } = await render({ value: [] });
    trigger.blur();
    trigger.click();
    await settle(fixture);
    expect(document.activeElement).toBe(trigger);
  });

  it('read-only: a press opens nothing, and the trigger never says it is open', async () => {
    const { fixture, trigger } = await render({ value: ['Admin'], readonly: true });
    trigger.click();
    await settle(fixture);
    expect([trigger.getAttribute('aria-expanded'), !!list()]).toEqual(['false', false]);
  });

  it('removable: each chip but a locked one has a remove control, named for its pick and never a tab stop', async () => {
    const { trigger } = await render({ value: ['Admin', 'GuestEditor', 'Billing'], removable: true, testId: 'roles' });
    expect(removes(trigger).map((r) => [r.getAttribute('role'), r.getAttribute('aria-label'), r.getAttribute('data-testid')])).toEqual([
      ['button', 'Remove Admin', 'roles-remove-Admin'],
      ['button', 'Remove Billing', 'roles-remove-Billing'],
    ]);
    expect(trigger.querySelector('button, [tabindex]'), 'a button holds no button and nothing with a tabindex').toBeNull();
    const chips = [...trigger.querySelectorAll('.badge')];
    expect(
      chips.map((c) => c.textContent?.trim()),
      "a chip's text is its label alone",
    ).toEqual(['Admin', 'GuestEditor', 'Billing']);
    expect(removes(chips[1]!), 'the locked choice has none').toEqual([]);
  });

  it('a press on a remove control takes that pick off as unticking its row does; the list stays shut and the trigger has focus', async () => {
    const { fixture, trigger, changes } = await render({ value: ['Admin', 'GuestEditor', 'Billing'], removable: true });
    trigger.blur();
    await settle(fixture);
    const told: string[] = [];
    for (const name of ['entered', 'typing', 'committed', 'opened', 'closed'] as const)
      fixture.componentInstance[name].subscribe(() => told.push(name));
    removes(trigger)[1]!.click();
    await settle(fixture);
    expect(changes).toEqual([['Admin', 'GuestEditor']]);
    expect(told, 'entered first, then one final change; the list was never opened').toEqual(['entered', 'committed']);
    expect([trigger.getAttribute('aria-expanded'), !!list()]).toEqual(['false', false]);
    expect(document.activeElement).toBe(trigger);
    expect(removes(trigger).map((r) => r.getAttribute('aria-label'))).toEqual(['Remove Admin']);
  });

  it('with the list open, a press on a remove control leaves it open and unticks the row', async () => {
    const { fixture, trigger, changes } = await render({ value: ['Admin', 'Billing'], removable: true });
    trigger.click();
    await settle(fixture);
    removes(trigger)[0]!.click();
    await settle(fixture);
    expect(changes).toEqual([['Billing']]);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    const ticks = rows().map((r) => (r.querySelector('input[type="checkbox"]') as HTMLInputElement).checked);
    expect(ticks).toEqual([false, false, false, true]);
    expect(document.activeElement).toBe(trigger);
  });

  it('a value that is no longer an option has a remove control too, and a press takes it off', async () => {
    const { fixture, trigger, changes } = await render({ value: ['Admin', 'Retired'], removable: true });
    const flagged = trigger.querySelector('[data-part="multi-select-stale"]')!;
    expect(flagged.textContent?.trim()).toBe('Retired');
    expect(removes(flagged).map((r) => r.getAttribute('aria-label'))).toEqual(['Remove Retired']);
    removes(flagged)[0]!.click();
    await settle(fixture);
    expect(changes).toEqual([['Admin']]);
    expect(trigger.querySelector('[data-part="multi-select-stale"]')).toBeNull();
  });

  it('a pick that is no longer an option has a Fix beside the trigger, which opens the list with that pick first in it', async () => {
    const { fixture, trigger, changes } = await render({ value: ['Admin', 'Retired'], testId: 'roles' });
    const fix = () => (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('[data-part="multi-select-fix"]');
    expect(fix()!.textContent?.trim()).toBe('Fix');
    expect(fix()!.getAttribute('data-testid')).toBe('roles-fix');
    fix()!.click();
    await settle(fixture);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(trigger);
    expect(rows()[0]!.textContent).toContain('Retired');
    rows()[0]!.click();
    await settle(fixture);
    expect(changes).toEqual([['Admin']]);
    expect(fix(), 'nothing is left to fix').toBeNull();
  });

  it('no Fix where there is nothing a person can fix: every pick an option, a control that cannot change, or a locked pick', async () => {
    for (const inputs of [
      { value: ['Admin'] },
      { value: ['Retired'], disabled: true },
      { value: ['Retired'], readonly: true },
      { value: ['Retired'], loading: true },
      { value: ['Retired'], pickedOptions: [{ value: 'Retired', label: 'Retired', disabled: true }] },
    ]) {
      const { fixture } = await render(inputs);
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-part="multi-select-fix"]'), JSON.stringify(inputs)).toBeNull();
    }
  });

  it('no remove control without removable, on a disabled or a read-only control, or where the trigger shows a count', async () => {
    for (const inputs of [
      {},
      { removable: true, disabled: true },
      { removable: true, readonly: true },
      { removable: true, summaryAfter: 1 },
    ]) {
      const { trigger } = await render({ value: ['Admin', 'Billing'], ...inputs });
      expect(removes(trigger), JSON.stringify(inputs)).toEqual([]);
    }
  });

  it('a value the program set shows its remove controls and fires nothing', async () => {
    const { fixture, trigger } = await render({ value: ['Admin'], removable: true });
    const told: string[] = [];
    fixture.componentInstance.committed.subscribe(() => told.push('committed'));
    fixture.componentRef.setInput('value', ['Admin', 'Auditor']);
    await settle(fixture);
    expect(removes(trigger).map((r) => r.getAttribute('aria-label'))).toEqual(['Remove Admin', 'Remove Auditor']);
    expect(told).toEqual([]);
  });

  it('an invalid value says so once its error shows, never on a field no one has used', async () => {
    const { fixture, trigger } = await render({ value: [], required: true, invalid: true });
    expect(trigger.getAttribute('aria-invalid')).toBeNull();
    fixture.componentRef.setInput('touched', true);
    fixture.componentRef.setInput('dirty', true);
    await settle(fixture);
    expect(trigger.getAttribute('aria-invalid')).toBe('true');
  });
});

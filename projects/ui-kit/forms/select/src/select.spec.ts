import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasSelect } from './select';
import { NasRow, type NasOption } from '@naswerks/ui-kit/forms/common';
import { NAS_KEY, pressKey as key } from '@naswerks/ui-kit/testing';

const PLANS: NasOption<string>[] = [
  { value: '', label: 'Default plan', note: 'Team' },
  { value: 'team', label: 'Team', group: 'For work', badges: [{ text: 'default', tone: 'primary' }] },
  { value: 'business', label: 'Business', group: 'For work' },
  { value: 'free', label: 'Free', group: 'For one person', disabled: true, disabledReason: 'no longer sold' },
  { value: 'free-trial', label: 'Free trial', group: 'For one person' },
];

/** Settles a render, the engine's deferred popup and the overlay it opens included. */
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

interface Plan {
  readonly id: string;
  readonly name: string;
}

@Component({
  imports: [NasSelect, NasRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <nas-select label="Plan" [options]="options()" [key]="byId" [(value)]="picked">
    <ng-template nasRow let-option let-selected="selected"
      ><span data-part="custom-row">{{ option.label }}{{ selected ? ' (on)' : '' }}</span></ng-template
    >
  </nas-select>`,
})
class ObjectsHost {
  readonly options = signal<NasOption<Plan>[]>([
    { value: { id: 'a', name: 'Free' }, label: 'Free' },
    { value: { id: 'b', name: 'Team' }, label: 'Team' },
  ]);
  readonly picked = signal<Plan | null>({ id: 'b', name: 'Team' });
  readonly byId = (plan: Plan) => plan.id;
}

describe('NasSelect (the one single pick)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  async function render(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(NasSelect<string>);
    fixture.componentRef.setInput('options', PLANS);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    const changes: (string | null)[] = [];
    fixture.componentInstance.value.subscribe((v) => changes.push(v));
    let opened = 0;
    let closed = 0;
    fixture.componentInstance.opened.subscribe(() => opened++);
    fixture.componentInstance.closed.subscribe(() => closed++);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const trigger = el.querySelector('[data-part="select-trigger"]') as HTMLButtonElement;
    trigger.focus();
    return { fixture, el, trigger, changes, opened: () => opened, closed: () => closed };
  }

  const list = () => document.querySelector('[data-part="select-list"]') as HTMLElement | null;
  const rows = () => [...(list()?.querySelectorAll('nas-option-row') ?? [])] as HTMLElement[];
  const label = (row: Element | null | undefined) => row?.querySelector('[data-part="option-label"]')?.textContent?.trim();
  /** The row the trigger points the keyboard at. */
  const active = (trigger: HTMLElement) => document.getElementById(trigger.getAttribute('aria-activedescendant') ?? '');

  it('shows the picked option on the trigger, and the placeholder on the muted rung when nothing is picked', async () => {
    const picked = await render({ value: 'business', label: 'Plan' });
    expect(picked.trigger.textContent).toContain('Business');
    expect(picked.trigger.getAttribute('aria-label'), 'the name says what is picked, not only what it is').toBe('Plan: Business');
    expect(picked.trigger.getAttribute('role'), "the engine's select: the trigger is a combobox").toBe('combobox');
    expect(picked.trigger.getAttribute('aria-haspopup')).toBe('listbox');
    expect(picked.trigger.getAttribute('aria-expanded')).toBe('false');
    expect(picked.trigger.classList.contains('input'), 'a field wears the field family').toBe(true);
    expect(picked.el.querySelector('[data-part="placeholder"]'), 'a pick shows no placeholder').toBeNull();

    const empty = await render({ value: null, placeholder: 'Choose a plan' });
    expect(empty.el.querySelector('[data-part="select-label"]')?.textContent?.trim()).toBe('Choose a plan');
    const words = empty.el.querySelector('[data-part="placeholder"]')!;
    expect(words.textContent?.trim()).toBe('Choose a plan');
    expect(words.classList.contains('text-base-content/70'), 'essential text: the muted rung, never a fainter opacity').toBe(true);
  });

  it('an option whose value is empty (null) is a pick like any other', async () => {
    const fixture = TestBed.createComponent(NasSelect<number | null>);
    fixture.componentRef.setInput('options', [
      { value: null, label: '-- Pick a source --' },
      { value: 7, label: 'Recipes' },
    ]);
    fixture.componentRef.setInput('value', null);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-part="select-label"]')?.textContent?.trim()).toBe('-- Pick a source --');
    expect(el.querySelector('[data-part="placeholder"]'), 'a row, never the placeholder').toBeNull();
    fixture.componentRef.setInput('value', 7);
    await settle(fixture);
    expect(el.querySelector('[data-part="select-label"]')?.textContent?.trim()).toBe('Recipes');
  });

  it('a pill wears the outline button, not the field', async () => {
    const { trigger } = await render({ value: 'team', variant: 'pill', size: 'xs' });
    expect([...trigger.classList]).toEqual(expect.arrayContaining(['btn', 'btn-outline', 'btn-primary', 'btn-xs']));
    expect(trigger.classList.contains('input')).toBe(false);
  });

  it("a field fills its column as a block-level flex and sets no width of its own: a page's `w-40` is never fought", async () => {
    const field = await render({ value: 'team' });
    expect([...field.el.classList]).toEqual(expect.arrayContaining(['flex', 'min-w-0']));
    expect(field.el.classList.contains('w-full'), "a host w-full beat the page's width utility").toBe(false);
    const pill = await render({ value: 'team', variant: 'pill' });
    expect(pill.el.classList.contains('inline-flex')).toBe(true);
  });

  it("opens the shared list: headings, the picked row checked, a disabled row saying why, each option's id its key", async () => {
    const { fixture, trigger, opened } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(opened()).toBe(1);
    expect(list()?.getAttribute('role')).toBe('listbox');
    expect(trigger.getAttribute('aria-controls'), 'the trigger controls the list').toBe(list()!.id);
    expect([...list()!.querySelectorAll('[role="group"]')].map((g) => g.getAttribute('aria-label'))).toEqual([
      'For work',
      'For one person',
    ]);
    expect(rows().map(label)).toEqual(['Default plan', 'Team', 'Business', 'Free', 'Free trial']);
    expect(
      rows().map((r) => r.id),
      '{list}-option-{key}',
    ).toEqual(PLANS.map((plan) => `${list()!.id}-option-${plan.value}`));

    const team = rows()[1];
    expect(team.getAttribute('role')).toBe('option');
    expect(team.getAttribute('aria-selected')).toBe('true');
    expect(team.querySelector('svg'), 'the picked row carries the check').not.toBeNull();
    expect(team.textContent).toContain('default');
    expect(rows()[0].textContent, 'quiet text on the right').toContain('Team');

    const free = rows()[3];
    expect(free.getAttribute('aria-disabled')).toBe('true');
    expect(free.textContent).toContain('no longer sold');
  });

  it("a click picks, closes, and focus is the trigger's", async () => {
    const { fixture, trigger, changes, closed } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    rows()[2].dispatchEvent(down);
    expect(down.defaultPrevented, 'a press in the list leaves focus on the trigger').toBe(true);
    rows()[2].click();
    await settle(fixture);

    expect(changes).toEqual(['business']);
    expect(list()).toBeNull();
    expect(closed()).toBe(1);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
    expect(trigger.textContent).toContain('Business');
  });

  it('a disabled row cannot be picked', async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);
    rows()[3].click();
    await settle(fixture);
    expect(changes).toEqual([]);
    expect(list(), 'the list stays open').not.toBeNull();
  });

  it('the keyboard: Arrow Down opens on the picked row, the arrows move, Enter picks and closes — focus never leaves the trigger', async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(list()).not.toBeNull();
    expect(label(active(trigger)), "the keyboard's place is the picked row").toBe('Team');
    expect(active(trigger)?.hasAttribute('data-highlighted'), 'and it is tinted').toBe(true);
    expect(document.activeElement).toBe(trigger);

    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(label(active(trigger))).toBe('Business');

    key(trigger, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(changes).toEqual(['business']);
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('Arrow Up on the trigger opens it too', async () => {
    const { fixture, trigger } = await render({ value: 'business' });
    const up = key(trigger, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    expect(up.defaultPrevented).toBe(true);
    expect(list()).not.toBeNull();
    expect(label(active(trigger))).toBe('Business');
  });

  it('the arrows skip a row that cannot be picked', async () => {
    const { fixture, trigger } = await render({ value: 'business' });
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(label(active(trigger))).toBe('Free trial');
  });

  it('Escape closes without a change, and stops there', async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    const heardAbove: string[] = [];
    const listener = (event: KeyboardEvent) => heardAbove.push(event.key);
    document.addEventListener('keydown', listener);
    const escape = key(trigger, 'Escape', NAS_KEY.escape);
    document.removeEventListener('keydown', listener);
    await settle(fixture);
    expect(escape.defaultPrevented, 'Escape stops here, so a modal around it stays open').toBe(true);
    expect(heardAbove, 'nor does a menu around it hear it (a details menu closes on a document Escape)').toEqual([]);
    expect(changes).toEqual([]);
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("picking the option already picked closes without a change — the engine's own pick event, no microtask", async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);
    key(trigger, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(changes).toEqual([]);
    expect(list()).toBeNull();

    trigger.click();
    await settle(fixture);
    rows()[1].click();
    await settle(fixture);
    expect(changes, 'a click on the picked row: the same').toEqual([]);
    expect(list()).toBeNull();
  });

  it('a letter jumps to the next row with that label', async () => {
    const { fixture, trigger } = await render({ value: '' });
    trigger.click();
    await settle(fixture);
    key(trigger, 'f', 70);
    await settle(fixture);
    expect(label(active(trigger)), 'Free cannot be picked, so the jump passes it').toBe('Free trial');
  });

  it('Tab closes the list at once — before the next change detection — and leaves the key to the browser, which moves focus on', async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);
    const tab = key(trigger, 'Tab', NAS_KEY.tab);
    expect(list(), "gone in the same task, so the browser's Tab cannot land on one of its options").toBeNull();
    expect(tab.defaultPrevented, "the key is the browser's: it moves focus to the next stop").toBe(false);
    expect(changes).toEqual([]);
  });

  it('a click outside closes it without a change', async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle(fixture);
    expect(list()).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(changes).toEqual([]);
  });

  it('disabled: nothing opens', async () => {
    const { fixture, trigger, opened } = await render({ value: '', disabled: true });
    expect(trigger.disabled).toBe(true);
    trigger.click();
    key(trigger, 'ArrowDown', NAS_KEY.down);
    key(trigger, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    expect(list()).toBeNull();
    expect(opened()).toBe(0);
  });

  it('open is read-only state, told by opened and closed', async () => {
    const { fixture, trigger, opened, closed } = await render({ value: 'team' });
    const select = fixture.componentInstance;
    expect(select.open()).toBe(false);
    expect('set' in select.open, 'no caller writes it').toBe(false);
    trigger.click();
    await settle(fixture);
    expect([select.open(), opened(), closed()]).toEqual([true, 1, 0]);
    trigger.click();
    await settle(fixture);
    expect([select.open(), opened(), closed()]).toEqual([false, 1, 1]);
  });

  it("the value door takes the person's pick path: by key or label, never a disabled option", async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    trigger.click();
    await settle(fixture);
    expect(fixture.componentInstance.writeValueText('business')).toBe(true);
    await settle(fixture);
    expect(changes).toEqual(['business']);
    expect(list(), 'a pick closes the list, whoever made it').toBeNull();
    expect(fixture.componentInstance.writeValueText('Free trial')).toBe(true);
    expect(fixture.componentInstance.writeValueText('free'), 'a disabled option').toBe(false);
    expect(fixture.componentInstance.writeValueText('nothing'), 'no such option').toBe(false);
    expect(changes).toEqual(['business', 'free-trial']);
  });

  it('a picked option that is disabled stays shown picked, and a click on another row still picks it', async () => {
    const plans: NasOption<string>[] = [
      { value: 'free', label: 'Free', disabled: true, disabledReason: 'not sold in this country' },
      { value: 'team', label: 'Team' },
      { value: 'business', label: 'Business' },
    ];
    const { fixture, trigger, changes } = await render({ options: plans, value: 'free' });
    trigger.click();
    await settle(fixture);
    expect(rows()[0].hasAttribute('data-selected'), 'the value it holds is drawn picked').toBe(true);
    expect(rows()[0].querySelector('[data-part="option-check"] svg'), 'with its check').not.toBeNull();
    expect(
      [rows()[0].getAttribute('aria-selected'), rows()[0].getAttribute('aria-disabled')],
      'and heard as it is drawn: picked, and not to be picked',
    ).toEqual(['true', 'true']);
    rows()[1].click();
    await settle(fixture);
    expect(changes, 'the click picks Team').toEqual(['team']);
    expect(list()).toBeNull();
  });

  it("a picked option that is disabled never holds the keyboard's pick either: the arrows and Enter pick another row", async () => {
    const plans: NasOption<string>[] = [
      { value: 'free', label: 'Free', disabled: true, disabledReason: 'not sold in this country' },
      { value: 'team', label: 'Team' },
      { value: 'business', label: 'Business' },
    ];
    const { fixture, trigger, changes } = await render({ options: plans, value: 'free' });
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(label(active(trigger))).toBe('Business');
    key(trigger, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(changes).toEqual(['business']);
    expect(list(), 'and the list closes').toBeNull();
  });

  it("beside a picked option that is disabled, Space picks the keyboard's row as Enter does — and a Space within the typeahead is a letter", async () => {
    const plans: NasOption<string>[] = [
      { value: 'free', label: 'Free', disabled: true, disabledReason: 'not sold in this country' },
      { value: 'team', label: 'Team' },
      { value: 'business', label: 'Business' },
    ];
    const typed = await render({ options: plans, value: 'free' });
    key(typed.trigger, 'ArrowDown', NAS_KEY.down);
    await settle(typed.fixture);
    key(typed.trigger, 'b', 66);
    await settle(typed.fixture);
    expect(label(active(typed.trigger))).toBe('Business');
    key(typed.trigger, ' ', NAS_KEY.space);
    await settle(typed.fixture);
    expect([typed.changes, !!list()], 'a letter of the search: nothing picked, the list open').toEqual([[], true]);
    typed.fixture.destroy();

    const { fixture, trigger, changes } = await render({ options: plans, value: 'free' });
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    key(trigger, ' ', NAS_KEY.space);
    await settle(fixture);
    expect([changes, !!list()], 'Space picks Business and closes').toEqual([['business'], false]);
  });

  it("a pick is found by its key: it survives a list fetched again, and a key function finds an object's pick", async () => {
    const fixture = TestBed.createComponent(ObjectsHost);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const trigger = el.querySelector('[data-part="select-trigger"]') as HTMLButtonElement;
    expect(el.querySelector('[data-part="select-label"]')?.textContent?.trim(), 'a new object with the picked key').toBe('Team');

    fixture.componentInstance.options.set([
      { value: { id: 'a', name: 'Free' }, label: 'Free' },
      { value: { id: 'b', name: 'Team' }, label: 'Team' },
    ]);
    await settle(fixture);
    trigger.click();
    await settle(fixture);
    expect(
      rows().map((r) => r.getAttribute('aria-selected')),
      'the pick survives the fetch',
    ).toEqual(['false', 'true']);
    expect(rows().map((r) => r.id)).toEqual([`${list()!.id}-option-a`, `${list()!.id}-option-b`]);
    expect(
      rows().map((r) => r.querySelector('[data-part="custom-row"]')?.textContent),
      'the row template draws the inside',
    ).toEqual(['Free', 'Team (on)']);
    expect(rows()[1].getAttribute('role'), 'the row stays the option').toBe('option');

    rows()[0].click();
    await settle(fixture);
    expect(fixture.componentInstance.picked()).toEqual({ id: 'a', name: 'Free' });
  });

  it('a press gives the trigger focus where the browser gives a pressed button none, so the keys work at once', async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    trigger.blur();
    trigger.click();
    await settle(fixture);
    expect(document.activeElement).toBe(trigger);
    key(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    key(trigger, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(changes).toEqual(['business']);
  });

  it('read-only: a press or a key opens nothing, and the trigger never says it is open', async () => {
    const { fixture, trigger, opened } = await render({ value: 'team', readonly: true });
    trigger.click();
    await settle(fixture);
    expect([trigger.getAttribute('aria-expanded'), !!list(), opened()]).toEqual(['false', false, 0]);
    for (const [name, code] of [
      ['ArrowDown', NAS_KEY.down],
      ['Enter', NAS_KEY.enter],
      [' ', NAS_KEY.space],
    ] as const) {
      key(trigger, name, code);
      await settle(fixture);
      expect([trigger.getAttribute('aria-expanded'), !!list()], name).toEqual(['false', false]);
    }
    expect(trigger.getAttribute('aria-readonly')).toBe('true');
  });

  it('an invalid value says so once its error shows, never on a field no one has used', async () => {
    const { fixture, trigger } = await render({ value: null, required: true, invalid: true });
    expect(trigger.getAttribute('aria-invalid'), 'a fresh field').toBeNull();
    fixture.componentRef.setInput('touched', true);
    fixture.componentRef.setInput('dirty', true);
    await settle(fixture);
    expect(trigger.getAttribute('aria-invalid'), 'used and still invalid').toBe('true');
  });

  it('object values with no key warn a developer: every one would share the key of the first', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const fixture = TestBed.createComponent(NasSelect<{ id: string }>);
      const options = [
        { value: { id: 'a' }, label: 'Free' },
        { value: { id: 'b' }, label: 'Team' },
      ];
      fixture.componentRef.setInput('options', options);
      await settle(fixture);
      expect(warn.mock.calls.map(([words]) => String(words)).join('\n')).toContain('[key]');
      warn.mockClear();
      const keyed = TestBed.createComponent(NasSelect<{ id: string }>);
      keyed.componentRef.setInput('options', options);
      keyed.componentRef.setInput('key', (value: { id: string }) => value.id);
      await settle(keyed);
      expect(warn, 'a key function: nothing to warn of').not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('keys pressed one after the other before the page has drawn act as they do one at a time', async () => {
    const { fixture, trigger, changes } = await render({ value: 'team' });
    key(trigger, 'ArrowDown', NAS_KEY.down);
    key(trigger, 'ArrowDown', NAS_KEY.down);
    key(trigger, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(changes, 'opened on the picked row, moved one down, picked').toEqual(['business']);
    expect(list()).toBeNull();
  });
});

import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NAS_VALUE_CONTROL } from '@naswerks/ui-kit/core';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { fakeScreen, NAS_KEY, NAS_PHONE, pressKey } from '@naswerks/ui-kit/testing';
import { NasCombobox } from './combobox';

const PATTERNS: NasOption<string>[] = [
  { value: 'mode:Read', label: 'mode:Read', group: 'Modes', note: 'every folder you read' },
  { value: 'mode:Write', label: 'mode:Write', group: 'Modes', note: 'every folder you write' },
  { value: 'Reports_*', label: 'Reports_*', group: 'Folders' },
  { value: 'Reports_rename', label: 'Reports_rename', group: 'Files' },
  { value: 'Projects_list', label: 'Projects_list', group: 'Files' },
];

/** Settles a render, the engine's deferred popup and the overlay it opens included. */
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('NasCombobox (free text with suggestions)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  async function render(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(NasCombobox);
    fixture.componentRef.setInput('options', PATTERNS);
    fixture.componentRef.setInput('label', 'Files');
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await settle(fixture);
    const field = (fixture.nativeElement as HTMLElement).querySelector('[data-part="combobox-field"]') as HTMLInputElement;
    return { fixture, field, value: () => fixture.componentInstance.value() };
  }

  async function type(fixture: ComponentFixture<unknown>, field: HTMLInputElement, text: string) {
    field.focus();
    field.value = text;
    field.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
    await settle(fixture);
  }

  const list = () => document.querySelector('[data-part="combobox-list"]') as HTMLElement | null;
  const rows = () => [...(list()?.querySelectorAll('[role="option"]') ?? [])] as HTMLElement[];
  const label = (row: Element | null | undefined) => row?.querySelector('[data-part="option-label"]')?.textContent?.trim();
  const highlighted = () =>
    rows()
      .filter((r) => r.hasAttribute('data-highlighted'))
      .map(label);

  it('is a text box with the combobox roles, closed until you type', async () => {
    const { field } = await render({ mono: true, placeholder: 'mode:Destructive' });
    expect(field.getAttribute('role')).toBe('combobox');
    expect(field.getAttribute('aria-autocomplete')).toBe('list');
    expect(field.getAttribute('aria-expanded')).toBe('false');
    expect(field.placeholder).toBe('mode:Destructive');
    expect(field.classList.contains('font-mono')).toBe(true);
    expect(list()).toBeNull();
  });

  it('typing shows the options that contain the text, any case, under their headings', async () => {
    const { fixture, field, value } = await render();
    await type(fixture, field, 'reports');
    expect(value()).toBe('reports');
    expect(field.getAttribute('aria-expanded')).toBe('true');
    expect(field.getAttribute('aria-controls')).toBe(list()!.id);
    expect(rows().map(label)).toEqual(['Reports_*', 'Reports_rename']);
    expect([...list()!.querySelectorAll('[role="group"]')].map((g) => g.getAttribute('aria-label'))).toEqual(['Folders', 'Files']);
  });

  it('the text is the value: nothing is highlighted, and nothing taken, until you move', async () => {
    const { fixture, field, value } = await render();
    await type(fixture, field, 'mode:');
    expect(highlighted(), 'no row is tinted').toEqual([]);
    const enter = pressKey(field, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(value(), 'Enter with nothing highlighted keeps the typed text').toBe('mode:');
    expect(enter.defaultPrevented, "and goes on to the box's own default (a form's submit)").toBe(false);
    expect(field.getAttribute('aria-activedescendant')).toBeNull();
    expect(list(), 'the list stays').not.toBeNull();
  });

  it('the arrows move a highlight the field points at; Enter takes it and closes', async () => {
    const { fixture, field, value } = await render();
    await type(fixture, field, 'mode');
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(field.getAttribute('aria-activedescendant'), 'the first arrow shows the first row').toBe(rows()[0].id);
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    const second = rows()[1];
    expect(field.getAttribute('aria-activedescendant')).toBe(second.id);
    expect(highlighted()).toEqual(['mode:Write']);

    pressKey(field, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0].id);

    pressKey(field, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(value()).toBe('mode:Read');
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  it('a click on an option takes it, and the field keeps focus', async () => {
    const { fixture, field, value } = await render();
    await type(fixture, field, 'proj');
    const row = rows()[0];
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    row.dispatchEvent(down);
    expect(down.defaultPrevented, 'the press does not steal focus from the field').toBe(true);
    row.click();
    await settle(fixture);
    expect(value()).toBe('Projects_list');
    expect(document.activeElement).toBe(field);
  });

  it('Escape closes the list and stops there; no match, no list', async () => {
    const { fixture, field } = await render();
    await type(fixture, field, 'Reports');
    const escape = pressKey(field, 'Escape', NAS_KEY.escape);
    await settle(fixture);
    expect(escape.defaultPrevented).toBe(true);
    expect(list()).toBeNull();

    await type(fixture, field, 'nothing-like-this');
    expect(list()).toBeNull();
    expect(field.getAttribute('aria-expanded')).toBe('false');
  });

  it('Tab closes the list at once, keeping the text', async () => {
    const { fixture, field, value } = await render();
    await type(fixture, field, 'Reports');
    pressKey(field, 'Tab', NAS_KEY.tab);
    expect(list(), 'gone in the same task').toBeNull();
    expect(value()).toBe('Reports');
  });

  it('match "given": the caller matched the options, so the list shows them as given, whatever was typed', async () => {
    const { fixture, field } = await render({ match: 'given' });
    await type(fixture, field, 'a word in no label');
    expect(rows().map(label), "every option, in the caller's order").toEqual(PATTERNS.map((p) => p.label));
  });

  it('match "contains" is the default: the same text narrows the list to nothing', async () => {
    const { fixture, field } = await render();
    await type(fixture, field, 'a word in no label');
    expect(list()).toBeNull();
  });

  it('picked: taking an option by Enter or a click emits it, after the value holds it; typing emits nothing', async () => {
    const { fixture, field, value } = await render();
    const seen: string[] = [];
    fixture.componentInstance.picked.subscribe((option) => seen.push(`${option.value}=${value()}`));
    await type(fixture, field, 'mode');
    expect(seen, 'typing is not a pick').toEqual([]);
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    pressKey(field, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    await type(fixture, field, 'proj');
    rows()[0].click();
    await settle(fixture);
    expect(seen).toEqual(['mode:Read=mode:Read', 'Projects_list=Projects_list']);
  });

  it('picked never fires for a row that cannot be picked', async () => {
    const { fixture, field } = await render({ match: 'given', options: [{ value: '', label: 'No page matches', disabled: true }] });
    const seen: string[] = [];
    fixture.componentInstance.picked.subscribe((option) => seen.push(option.label));
    await type(fixture, field, 'zzz');
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    pressKey(field, 'Enter', NAS_KEY.enter);
    rows()[0].click();
    await settle(fixture);
    expect(seen).toEqual([]);
  });

  it('Arrow Down on an empty field opens every option on the first', async () => {
    const { fixture, field } = await render();
    field.focus();
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(rows().length).toBe(PATTERNS.length);
    expect(field.getAttribute('aria-activedescendant')).toBe(rows()[0].id);
  });

  it("a list cut at its limit says how many more there are, in a last line that is no option, and opens at its field's width", async () => {
    const { fixture, field } = await render({ limit: 2 });
    await type(fixture, field, 'e');
    expect(rows().map(label)).toEqual(['mode:Read', 'mode:Write']);
    const cut = list()!.querySelector('[data-part="list-cut"]');
    expect(cut?.textContent?.trim()).toBe('and 3 more. Keep typing to narrow the list.');
    expect(cut?.getAttribute('role'), 'never an option').toBe('presentation');
    const pane = list()!.closest('.cdk-overlay-pane') as HTMLElement;
    expect(pane.style.minWidth, "not a minimum: the field's own width").toBe('');

    await type(fixture, field, 'mode');
    expect(list()!.querySelector('[data-part="list-cut"]'), 'no cut, no line').toBeNull();
  });

  /** A text that names a disabled option, and an option that holds it. */
  const FILES: NasOption<string>[] = [
    { value: 'notes', label: 'notes', disabled: true, disabledReason: 'retired' },
    { value: 'notes_file', label: 'notes_file' },
  ];

  it('when the text names a disabled option, a click on another option still takes it', async () => {
    const { fixture, field, value } = await render({ options: FILES });
    await type(fixture, field, 'notes');
    expect(rows().map(label)).toEqual(['notes', 'notes_file']);
    expect(
      [rows()[0].getAttribute('aria-selected'), rows()[0].getAttribute('aria-disabled')],
      'the option it names: heard picked, and not to be picked',
    ).toEqual(['true', 'true']);
    rows()[1].click();
    await settle(fixture);
    expect(value()).toBe('notes_file');
  });

  it('when the text names a disabled option, the arrows and Enter still take another option', async () => {
    const { fixture, field, value } = await render({ options: FILES });
    await type(fixture, field, 'notes');
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(field.getAttribute('aria-activedescendant')).toBe(rows()[1].id);
    pressKey(field, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(value()).toBe('notes_file');
    expect(list()).toBeNull();
  });

  it('the value door never moves focus: a pick made through it leaves focus where it was', async () => {
    const { fixture } = await render({ options: FILES });
    const elsewhere = document.body.appendChild(document.createElement('input'));
    try {
      elsewhere.focus();
      const door = fixture.debugElement.injector.get(NAS_VALUE_CONTROL);
      expect(door.writeValueText('notes_file')).toBe(true);
      await settle(fixture);
      expect(fixture.componentInstance.value()).toBe('notes_file');
      expect(document.activeElement, 'focus stays where the person left it').toBe(elsewhere);
    } finally {
      elsewhere.remove();
    }
  });

  it('a cut list is heard: the field is described by the cut line, which names the count', async () => {
    const { fixture, field } = await render({ limit: 2 });
    await type(fixture, field, 'e');
    const ids = (field.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    const words = ids.map((id) => document.getElementById(id)?.textContent?.trim() ?? '').join(' ');
    expect(words, "the field's description").toContain('and 3 more');

    await type(fixture, field, 'mode');
    expect(field.getAttribute('aria-describedby'), 'no cut, no description').toBeNull();
  });

  it('an open tooltip and the cut line both describe the field, whichever came first and whichever goes', async () => {
    const screen = fakeScreen(NAS_PHONE);
    try {
      const { fixture, field } = await render({ limit: 2, triggerTitle: 'a file name or a mode pattern' });
      document.body.appendChild(fixture.nativeElement);
      const ids = () => (field.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      const bubble = () => document.querySelector('[data-part="tooltip"]') as HTMLElement | null;
      field.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await settle(fixture);
      const hintId = bubble()!.id;
      expect(ids(), 'the long press: its words').toEqual([hintId]);
      await type(fixture, field, 'e');
      expect([!!bubble(), ids().sort()], 'then the list is cut: both').toEqual([
        true,
        [hintId, document.querySelector('[data-part="list-cut"]')!.id].sort(),
      ]);
      await type(fixture, field, 'mode');
      expect([!!bubble(), ids()], 'then the cut goes: the open bubble stays its description').toEqual([true, [hintId]]);
      fixture.nativeElement.remove();
    } finally {
      screen.restore();
      document.querySelectorAll('[data-part="tooltip"]').forEach((b) => b.remove());
    }
  });

  it("the list is exactly its field's width: no minimum of the panel's own", async () => {
    const { fixture, field } = await render();
    await type(fixture, field, 'e');
    expect(list()!.classList.contains('min-w-48'), 'a field under 12rem keeps a list as narrow as itself').toBe(false);
    expect(list()!.classList.contains('w-full')).toBe(true);
  });

  it("the value door takes an option's key or label as a pick, any other text as typed", async () => {
    const { fixture } = await render();
    const combobox = fixture.componentInstance;
    const seen: string[] = [];
    combobox.picked.subscribe((option) => seen.push(option.value));
    expect(combobox.writeValueText('Reports_rename')).toBe(true);
    expect(combobox.value()).toBe('Reports_rename');
    expect(combobox.writeValueText('mode:*')).toBe(true);
    expect(combobox.value(), 'free text is a value').toBe('mode:*');
    expect(seen, 'only the option was a pick').toEqual(['Reports_rename']);
    expect(combobox.choiceWords).toEqual(PATTERNS.map((p) => p.label));
  });

  it('an invalid text says so once its error shows, never on a box no one has used', async () => {
    const { fixture, field } = await render({ required: true, invalid: true });
    expect(field.getAttribute('aria-invalid')).toBeNull();
    fixture.componentRef.setInput('touched', true);
    fixture.componentRef.setInput('dirty', true);
    await settle(fixture);
    expect(field.getAttribute('aria-invalid')).toBe('true');
  });

  it('Arrow Up goes to the last row, a row that takes the typed text above the options or not', async () => {
    const { fixture, field } = await render({ typed: true });
    await type(fixture, field, 'reports');
    pressKey(field, 'ArrowUp', NAS_KEY.up);
    await settle(fixture);
    expect(rows().map(label)).toEqual(['Use “reports”', 'Reports_*', 'Reports_rename']);
    expect(highlighted()).toEqual(['Reports_rename']);
  });

  it('keys that follow the typing before the page has drawn act on the rows for the text in the box', async () => {
    const { fixture, field, value } = await render();
    const typed = (text: string) => {
      field.focus();
      field.value = text;
      field.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
    };
    await type(fixture, field, 'mode');
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    typed('reports');
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    pressKey(field, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(value()).toBe('Reports_rename');
    typed('proj');
    pressKey(field, 'ArrowDown', NAS_KEY.down);
    pressKey(field, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(value()).toBe('Projects_list');
    expect(list()).toBeNull();
  });
});

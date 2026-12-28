import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { NAS_VALUE_CONTROL } from '@naswerks/ui-kit/core';
import { selectStateOf } from '@naswerks/ui-kit/testing';
import { configChoices, configValue, type NasConfigFieldModel, type NasConfigValue } from './config-field-model';
import { NasConfigField } from './config-field';

describe('NasConfigField (the one field renderer)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  function render(field: NasConfigFieldModel, disabled = false) {
    const fixture = TestBed.createComponent(NasConfigField);
    fixture.componentRef.setInput('field', field);
    fixture.componentRef.setInput('disabled', disabled);
    fixture.detectChanges();
    const values: NasConfigValue[] = [];
    fixture.componentInstance.value.subscribe((v) => values.push(v ?? null));
    // The value door, provided on the field's own element.
    const control = fixture.debugElement.injector.get(NAS_VALUE_CONTROL);
    return { fixture, el: fixture.nativeElement as HTMLElement, values, control };
  }

  function type(el: HTMLElement, raw: string) {
    const box = el.querySelector('input') as HTMLInputElement;
    box.value = raw;
    box.dispatchEvent(new Event('change'));
  }

  const SIZE: NasConfigFieldModel = { name: 'pageSize', label: 'Page size', kind: 'integer', value: 3 };
  const errorOf = (el: HTMLElement) => el.querySelector('[data-part="field-error"]')?.textContent?.trim() ?? null;

  /** A field under a reactive form, with a submit. */
  @Component({
    imports: [NasConfigField, ReactiveFormsModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<nas-config-field [field]="field" [formControl]="control" [submitted]="submitted()" />`,
  })
  class InForm {
    readonly field: NasConfigFieldModel = { name: 'title', label: 'Title', kind: 'text', value: null };
    readonly control = new FormControl<NasConfigValue>(null, Validators.required);
    readonly submitted = signal(false);
  }

  /** A whole-number field under a reactive form. */
  @Component({
    imports: [NasConfigField, ReactiveFormsModule],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `<nas-config-field [field]="field" [formControl]="control" />`,
  })
  class SizeInForm {
    readonly field = SIZE;
    readonly control = new FormControl<NasConfigValue>(3, { nonNullable: true });
  }

  it('a whole-number field steps by one, shows its unit, and emits whole numbers only', () => {
    const { el, values } = render({
      name: 'billing.seats',
      label: 'Seats',
      kind: 'integer',
      value: 25,
      min: 5,
      max: 500,
      unit: 'people',
    });
    const box = el.querySelector('[data-field="billing.seats"] input') as HTMLInputElement;
    expect(box.type).toBe('number');
    expect(box.getAttribute('step')).toBe('1');
    expect(box.getAttribute('min')).toBe('5');
    expect(el.querySelector('[data-part="unit"]')?.textContent?.trim()).toBe('(people)');
    type(el, '40');
    type(el, '12.5');
    type(el, '');
    expect(values, 'a fraction is not a whole number: nothing is emitted for it').toEqual([40, null]);
  });

  it('a required choice offers its choices in their own words, with no "(none)" row', () => {
    const field: NasConfigFieldModel = {
      name: 'billing.plan',
      label: 'Plan',
      kind: 'choice',
      value: 'team',
      required: true,
      choices: [
        { value: 'free', label: 'Free', note: 'One person' },
        { value: 'team', label: 'Team' },
      ],
    };
    const { el } = render(field);
    const state = selectStateOf(el.querySelector('[data-field="billing.plan"] nas-select'));
    expect(state.options.map((o) => [o.value, o.label])).toEqual([
      ['free', 'Free'],
      ['team', 'Team'],
    ]);
    expect(state.value).toBe('team');
    expect(el.querySelector('[data-field="billing.plan"]')?.closest('label'), 'never inside a label element').toBeNull();
  });

  it('a read-only field is shown, disabled, and never emits', () => {
    const { el, values } = render({
      name: 'billing.country',
      label: 'Country',
      kind: 'text',
      value: 'Canada',
      readonly: true,
    });
    const box = el.querySelector('input') as HTMLInputElement;
    expect(box.value).toBe('Canada');
    expect(box.disabled).toBe(true);
    type(el, 'Mexico');
    expect(values).toEqual([]);
  });

  it('the control: an editable text field emits its trimmed text, and a blank as null', () => {
    const { values, el } = render({ name: 'note', label: 'Note', kind: 'text', value: null });
    type(el, '  kept  ');
    type(el, '   ');
    expect(values).toEqual(['kept', null]);
  });

  it("the value door: each kind takes its text by the path of a person's edit, and says what it offers", () => {
    const choice = render({
      name: 'level',
      label: 'Level',
      kind: 'choice',
      value: 'off',
      required: true,
      choices: [
        { value: 'off', label: 'Off' },
        { value: 'on', label: 'On' },
      ],
    });
    expect(choice.control.writeValueText('On'), 'a choice by its label, through its select').toBe(true);
    expect(choice.control.writeValueText('off'), 'or by its key').toBe(true);
    expect(choice.control.writeValueText('sideways')).toBe(false);
    expect(choice.values).toEqual(['on', 'off']);
    expect(choice.control.choiceWords).toEqual(['Off', 'On']);

    const flag = render({ name: 'on', label: 'On', kind: 'flag', value: false });
    expect([flag.control.writeValueText('true'), flag.control.writeValueText('false'), flag.control.writeValueText('yes')]).toEqual([
      true,
      true,
      false,
    ]);
    expect(flag.values).toEqual([true, false]);
    expect(flag.control.choiceWords).toEqual(['true', 'false']);

    const integer = render({ name: 'size', label: 'Size', kind: 'integer', value: 1 });
    expect([integer.control.writeValueText('12'), integer.control.writeValueText('1.5')]).toEqual([true, false]);
    expect(integer.values).toEqual([12]);

    const text = render({ name: 'note', label: 'Note', kind: 'text', value: null });
    expect(text.control.writeValueText('  kept  ')).toBe(true);
    expect(text.values).toEqual(['kept']);

    const locked = render({ name: 'country', label: 'Country', kind: 'text', value: 'Canada', readonly: true });
    expect([locked.control.valueDisabled, locked.control.writeValueText('Mexico')]).toEqual([true, false]);
    expect(locked.values).toEqual([]);
  });

  it('the pure reads: a choice list leads with "(none)" unless required; a value is typed as its field', () => {
    expect(configChoices({ name: 'x', label: 'X', kind: 'choice', value: null, choices: ['a'] }).map((o) => o.label)).toEqual([
      '(none)',
      'a',
    ]);
    expect(configValue({ name: 'x', label: 'X', kind: 'number', value: null }, '0.45')).toBe(0.45);
    expect(configValue({ name: 'x', label: 'X', kind: 'number', value: null }, 'abc')).toBeUndefined();
    expect(configValue({ name: 'x', label: 'X', kind: 'flag', value: null }, true)).toBe(true);
  });

  it('a refused edit stays in the box as an error, the value as it was; a whole number clears it', async () => {
    const { fixture, el, values } = render(SIZE);
    const box = el.querySelector('input') as HTMLInputElement;
    box.focus();
    type(el, '1.5');
    box.blur();
    await fixture.whenStable();
    expect(box.value).toBe('1.5');
    expect(values).toEqual([]);
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(errorOf(el), "the kit's word for its kind").toBe('Enter a whole number');
    expect(fixture.componentInstance.fieldStatus().errors).toEqual([{ kind: 'integer' }]);
    type(el, '4');
    await fixture.whenStable();
    expect([values, errorOf(el), box.getAttribute('aria-invalid')]).toEqual([[4], null, null]);
    type(el, '4.5');
    type(el, '4');
    await fixture.whenStable();
    expect([values, errorOf(el)], 'back to the value it holds').toEqual([[4], null]);
  });

  it('text a number box can read as no number is an error, never an empty field', async () => {
    const { fixture, el, values } = render(SIZE);
    const box = el.querySelector('input') as HTMLInputElement;
    Object.defineProperty(box, 'validity', { configurable: true, value: { badInput: true, valid: false } });
    box.focus();
    type(el, '');
    box.blur();
    await fixture.whenStable();
    expect(values).toEqual([]);
    expect(fixture.componentInstance.fieldStatus().errors).toEqual([{ kind: 'parse' }]);
    fixture.componentRef.setInput('value', 5);
    await fixture.whenStable();
    expect(box.value, 'a value the program sets replaces it').toBe('5');
    expect(errorOf(el)).toBeNull();
  });

  it('a form hears a number it cannot take as an error, and its reset clears the box', async () => {
    const fixture = TestBed.createComponent(SizeInForm);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const { control } = fixture.componentInstance;
    const box = el.querySelector('input')!;
    type(el, '1.5');
    await fixture.whenStable();
    expect([control.value, control.valid, Object.keys(control.errors ?? {})]).toEqual([3, false, ['integer']]);
    // The browser keeps the text of a number box that holds none out of its value.
    Object.defineProperty(box, 'validity', { configurable: true, value: { badInput: true, valid: false } });
    type(el, '');
    await fixture.whenStable();
    expect(Object.keys(control.errors ?? {})).toEqual(['parse']);
    control.reset();
    await fixture.whenStable();
    expect([control.valid, box.value]).toEqual([true, '3']);
  });

  it('a value the program sets replaces a refused edit', async () => {
    const { fixture, el } = render(SIZE);
    type(el, '1.5');
    fixture.componentRef.setInput('value', 7);
    await fixture.whenStable();
    expect((el.querySelector('input') as HTMLInputElement).value).toBe('7');
    expect(fixture.componentInstance.fieldStatus().invalid).toBe(false);
  });

  it('a field handed again replaces a refused edit where its value is another, and keeps it where it is the same', async () => {
    const { fixture, el } = render(SIZE);
    type(el, '1.5');
    fixture.componentRef.setInput('field', { ...SIZE, hint: 'Rows a page shows' });
    await fixture.whenStable();
    expect((el.querySelector('input') as HTMLInputElement).value, 'the same value, a new hint').toBe('1.5');
    fixture.componentRef.setInput('field', { ...SIZE, value: 9 });
    await fixture.whenStable();
    expect((el.querySelector('input') as HTMLInputElement).value).toBe('9');
    expect(fixture.componentInstance.fieldStatus()).toMatchObject({ invalid: false, errors: [] });
  });

  it('a required field nobody has been in shows its error once the form is submitted', async () => {
    const fixture = TestBed.createComponent(InForm);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector('input')!;
    expect([errorOf(el), box.getAttribute('aria-invalid')]).toEqual([null, null]);
    fixture.componentInstance.submitted.set(true);
    await fixture.whenStable();
    expect([errorOf(el), box.getAttribute('aria-invalid')]).toEqual(['Required', 'true']);
  });

  it('a text box carries the shortest and the longest text the form takes', async () => {
    const { fixture, el } = render({ name: 'title', label: 'Title', kind: 'text', value: null });
    fixture.componentRef.setInput('minLength', 3);
    fixture.componentRef.setInput('maxLength', 40);
    await fixture.whenStable();
    const box = el.querySelector('input')!;
    expect([box.getAttribute('minlength'), box.getAttribute('maxlength')]).toEqual(['3', '40']);
  });

  it('spaces around a text go as it is taken, though its value stays the same', async () => {
    const { fixture, el, values } = render({ name: 'title', label: 'Title', kind: 'text', value: 'Weekly' });
    type(el, '  Weekly ');
    await fixture.whenStable();
    expect([(el.querySelector('input') as HTMLInputElement).value, values]).toEqual(['Weekly', []]);
  });
});

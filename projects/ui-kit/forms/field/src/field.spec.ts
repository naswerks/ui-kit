import { ChangeDetectionStrategy, Component, signal, type Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, disabled, form, minLength, pattern, readonly, required } from '@angular/forms/signals';
import { NAS_FIELD_CONTROL, type NasFieldControl, type NasFieldStatus } from '@naswerks/ui-kit/core';
import { NasBulletList } from '@naswerks/ui-kit/forms/bullet-list';
import { NasDateRange } from '@naswerks/ui-kit/forms/date-range';
import { NasMoneyBox } from '@naswerks/ui-kit/forms/money-box';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasTree } from '@naswerks/ui-kit/lists/tree';
import { pickInSelect } from '@naswerks/ui-kit/testing';
import { NasField } from './field';
import { NasFieldInput } from './field-input';

const OPTIONS = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' },
];

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((done) => setTimeout(done, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

/** A select in a frame, bound each of the four ways, each required, one frame submitted on demand. */
@Component({
  imports: [NasField, NasSelect, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-field label="Region" hint="Where it runs" [submitted]="submitted()" data-testid="formField">
      <nas-select label="Region" [options]="options" [formField]="f.v" />
    </nas-field>
    <nas-field label="Region" hint="Where it runs" [submitted]="submitted()" data-testid="formControl">
      <nas-select label="Region" [options]="options" [formControl]="reactive" />
    </nas-field>
    <nas-field label="Region" hint="Where it runs" [submitted]="submitted()" data-testid="ngModel">
      <nas-select label="Region" [options]="options" [(ngModel)]="plain" name="region" required />
    </nas-field>
    <nas-field label="Region" hint="Where it runs" [submitted]="submitted()" data-testid="value">
      <nas-select label="Region" [options]="options" [(value)]="bound" required [invalid]="!bound()" [errors]="bound() ? [] : missing" />
    </nas-field>
  `,
})
class FourWays {
  readonly options = OPTIONS;
  readonly model = signal({ v: '' });
  readonly f = form(this.model, (p) => required(p.v));
  readonly reactive = new FormControl<string | null>(null, Validators.required);
  plain: string | null = null;
  readonly bound = signal<string | null>(null);
  readonly missing = [{ kind: 'required' }];
  readonly submitted = signal(false);
}

/** Native inputs in frames: a reactive one, a signal-forms one with a reason it is disabled, a plain one with its own description. */
@Component({
  imports: [NasField, NasFieldInput, FormField, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-field label="Name" hint="As it prints" clearable testId="name" data-testid="reactive">
      <input nasFieldInput class="input" [formControl]="name" />
    </nas-field>
    <nas-field label="Code" data-testid="locked">
      <input nasFieldInput class="input" [formField]="f.code" />
    </nas-field>
    <nas-field label="Note" hint="One line" data-testid="own">
      <input nasFieldInput class="input" aria-describedby="note-help" value="kept" />
    </nas-field>
    <span id="note-help">The note's own help</span>
    <nas-field label="Name" [state]="state()" data-testid="states">
      <input nasFieldInput class="input" [formControl]="name" />
    </nas-field>
    <nas-field label="Name" hint="As it prints" orientation="horizontal" [size]="size()" [state]="state()" data-testid="beside">
      <input nasFieldInput class="input" [formControl]="name" />
    </nas-field>
  `,
})
class Natives {
  readonly name = new FormControl('Ada', { validators: [Validators.required, Validators.maxLength(10)], nonNullable: true });
  readonly model = signal({ code: 'A1' });
  readonly f = form(this.model, (p) => disabled(p.code, () => 'Codes are set by the registry'));
  readonly state = signal<'editable' | 'loading' | 'preview' | 'read-only'>('editable');
  readonly size = signal<'md' | 'sm'>('md');
}

/** A host's own control, joining a frame by the documented interface. */
@Component({
  selector: 'host-stars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" id="stars-button">3 stars</button>`,
  providers: [{ provide: NAS_FIELD_CONTROL, useExisting: HostStars }],
})
class HostStars implements NasFieldControl {
  readonly fieldStatus = signal<NasFieldStatus>({
    required: true,
    invalid: true,
    touched: true,
    dirty: true,
    disabled: false,
    errors: [{ kind: 'min', message: 'Give at least one star' }],
    disabledReasons: [],
    displayText: '3 stars',
  });
  focusTarget(): HTMLElement | null {
    return document.getElementById('stars-button');
  }
}

@Component({
  imports: [NasField, HostStars],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-field label="Rating" data-testid="stars"><host-stars /></nas-field>`,
})
class OwnControl {}

/** A password with several things wrong at once, in a field that shows the first and in one that shows them all. */
@Component({
  imports: [NasField, NasFieldInput, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-field label="Password" submitted data-testid="first"><input nasFieldInput [formField]="f.password" /></nas-field>
    <nas-field label="Password" submitted allErrors testId="password" data-testid="all">
      <input nasFieldInput [formField]="f.password" />
    </nas-field>
  `,
})
class SeveralErrors {
  readonly model = signal({ password: 'abc' });
  readonly f = form(this.model, (p) => {
    minLength(p.password, 8, { message: 'Use at least 8 characters' });
    pattern(p.password, /\d/);
  });
}

/** A host's own control of several checkboxes: the element around them is its group, and what its label names. */
@Component({
  selector: 'host-days',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="group" id="days-group">
      <label><input type="checkbox" id="days-first" /> Monday</label>
      <label><input type="checkbox" /> Tuesday</label>
    </div>
  `,
  providers: [{ provide: NAS_FIELD_CONTROL, useExisting: HostDays }],
})
class HostDays implements NasFieldControl {
  readonly fieldStatus = signal<NasFieldStatus>({
    required: false,
    invalid: false,
    touched: false,
    dirty: false,
    disabled: false,
    errors: [],
    disabledReasons: [],
    displayText: 'Monday',
  });
  focusTarget(): HTMLElement | null {
    return document.getElementById('days-first');
  }
  labelTarget(): HTMLElement | null {
    return document.getElementById('days-group');
  }
}

@Component({
  imports: [NasField, HostDays],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-field label="Days" hint="When it runs" data-testid="days"><host-days /></nas-field>`,
})
class OwnGroup {}

/** Values of several lines, drawn as text: a text area's, and a list's items. */
@Component({
  imports: [NasField, NasFieldInput, NasBulletList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-field label="Address" state="read-only" data-testid="address">
      <textarea nasFieldInput [value]="address"></textarea>
    </nas-field>
    <nas-field label="Steps" state="preview" data-testid="steps"><nas-bullet-list [value]="['One', 'Two']" /></nas-field>
  `,
})
class Lines {
  readonly address = '12 Harbor Road\nElm Crossing';
}

/** A required amount in a frame, under a reactive form. */
@Component({
  imports: [NasField, NasMoneyBox, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-field label="Price" [submitted]="submitted()" data-testid="price"><nas-money-box [formControl]="price" /></nas-field>`,
})
class RequiredAmount {
  readonly price = new FormControl<number | null>(null, Validators.required);
  readonly submitted = signal(false);
}

/** Boxes a person cannot change, each offered a clear button, bound three ways. */
@Component({
  imports: [NasField, NasFieldInput, FormField, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-field label="Name" clearable testId="reactive"><input nasFieldInput readonly [formControl]="name" /></nas-field>
    <nas-field label="Name" clearable testId="signal"><input nasFieldInput [formField]="f.name" /></nas-field>
    <nas-field label="Name" clearable testId="plain"><input nasFieldInput [readonly]="locked()" value="Ada" /></nas-field>
  `,
})
class Locked {
  readonly name = new FormControl('Ada');
  readonly f = form(signal({ name: 'Ada' }), (p) => readonly(p.name));
  readonly locked = signal(true);
}

/** Previews of a record that loads after them: a signal form's text, a value on the page, and a choice whose options come later. */
@Component({
  imports: [NasField, NasFieldInput, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-field label="Name" state="preview" data-testid="signal"><input nasFieldInput [formField]="f.name" /></nas-field>
    <nas-field label="Name" state="preview" data-testid="plain"><input nasFieldInput [value]="record().name" /></nas-field>
    <nas-field label="Plan" state="preview" data-testid="choice">
      <select nasFieldInput>
        @for (plan of plans(); track plan) {
          <option>{{ plan }}</option>
        }
      </select>
    </nas-field>
    <nas-field label="Password" state="read-only" data-testid="password">
      <input nasFieldInput type="password" [value]="record().name" />
    </nas-field>
  `,
})
class Late {
  readonly record = signal({ name: '' });
  readonly f = form(this.record);
  readonly plans = signal<readonly string[]>([]);
}

/** Controls whose label can name no single box: a tree, a list, a range, each with a hint. */
@Component({
  imports: [NasField, NasTree, NasBulletList, NasDateRange],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-field label="Folder" hint="Where it is kept" data-testid="tree"><nas-tree [nodes]="nodes" /></nas-field>
    <nas-field label="Steps" hint="One a line" data-testid="list"><nas-bullet-list [value]="['One', 'Two']" /></nas-field>
    <nas-field label="Period" hint="Both days count" data-testid="range"><nas-date-range /></nas-field>
  `,
})
class Several {
  readonly nodes = [{ key: 'reports', label: 'Reports' }];
}

/** A set of radio buttons, and boxes to tick, under signal forms. */
@Component({
  imports: [NasField, NasFieldInput, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-field label="Plan" hint="Change it any time" [state]="state()" [submitted]="submitted()" data-testid="plan">
      <label><input nasFieldInput type="radio" value="monthly" [formField]="f.plan" /> Monthly</label>
      <label><input nasFieldInput type="radio" value="yearly" [formField]="f.plan" /> Yearly</label>
    </nas-field>
    <nas-field label="Terms" [state]="state()" [submitted]="submitted()" data-testid="terms">
      <label><input nasFieldInput type="checkbox" [formField]="f.terms" /> I accept the terms</label>
    </nas-field>
    <nas-field label="Archive old items" [state]="state()" data-testid="toggle">
      <input nasFieldInput type="checkbox" class="toggle" [formField]="f.archive" />
    </nas-field>
  `,
})
class Ticks {
  readonly model = signal({ plan: '', terms: false, archive: true });
  readonly f = form(this.model, (p) => {
    required(p.plan);
    required(p.terms, { message: 'Accept the terms to go on' });
  });
  readonly state = signal<'editable' | 'preview'>('editable');
  readonly submitted = signal(false);
}

const render = async <T>(type: Type<T>) => {
  const fixture = TestBed.createComponent(type);
  document.body.appendChild(fixture.nativeElement);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const frame = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;
  return { fixture, el, frame, done: () => fixture.nativeElement.remove() };
};

/**
 * THE FIELD FRAME (the field-frame contract): in all four binding ways it ties its label, hint and error to the element a person
 * focuses (inside the select, its trigger) and keeps that element's own description; the control says `aria-required`; the error
 * shows once touched and changed or once submitted, in its own words or the kit's for its kind; a disabled field gives its
 * reasons; preview and read-only draw the control's display text; a host's own control joins by the interface, a native input by
 * the directive.
 */
describe('nas-field', () => {
  it('in all four binding ways: the label names the trigger, the trigger says required, and the hint describes it', async () => {
    const { frame, done } = await render(FourWays);
    for (const binding of ['formField', 'formControl', 'ngModel', 'value']) {
      const box = frame(binding);
      const trigger = box.querySelector<HTMLElement>('[data-part="select-trigger"]')!;
      const label = box.querySelector('label[data-part="field-label"]')!;
      expect(label.getAttribute('for'), binding).toBe(trigger.id);
      expect(trigger.id, binding).not.toBe('');
      expect(trigger.getAttribute('aria-required'), binding).toBe('true');
      expect(box.querySelector('[data-part="field-required"]'), binding).not.toBeNull();
      const hint = box.querySelector('[data-part="field-hint"]')!;
      expect(trigger.getAttribute('aria-describedby')?.split(' '), binding).toContain(hint.id);
      expect(box.querySelector('[data-part="field-error"]'), `${binding}: no error before a person was here`).toBeNull();
    }
    done();
  });

  it('in all four binding ways: once submitted, a required field with no value shows the kit word for its kind, and it describes the trigger', async () => {
    const { fixture, frame, done } = await render(FourWays);
    fixture.componentInstance.submitted.set(true);
    await settle(fixture);
    for (const binding of ['formField', 'formControl', 'ngModel', 'value']) {
      const box = frame(binding);
      const error = box.querySelector('[data-part="field-error"]');
      expect(error?.textContent?.trim(), binding).toBe('Required');
      const trigger = box.querySelector<HTMLElement>('[data-part="select-trigger"]')!;
      expect(trigger.getAttribute('aria-describedby')?.split(' '), binding).toContain(error!.id);
    }
    done();
  });

  it('with allErrors every error has a line of its own, in one element that describes the control; without it, the first alone', async () => {
    const { fixture, frame, done } = await render(SeveralErrors);
    const error = (id: string) => frame(id).querySelector<HTMLElement>('[data-part="field-error"]');
    expect(error('first')!.textContent?.trim()).toBe('Use at least 8 characters');
    const lines = () => error('all')!.textContent?.split('\n');
    expect(lines()).toEqual(['Use at least 8 characters', 'Invalid format']);
    expect(
      ['all', 'first'].map((id) => error(id)!.classList.contains('whitespace-pre-line')),
      'its lines are drawn as lines',
    ).toEqual([true, false]);
    expect(error('all')!.getAttribute('data-testid')).toBe('password-error');
    expect(frame('all').querySelector('input')!.getAttribute('aria-describedby')?.split(' ')).toContain(error('all')!.id);
    fixture.componentInstance.model.set({ password: 'abc1' });
    await settle(fixture);
    expect(lines(), 'one is put right').toEqual(['Use at least 8 characters']);
    fixture.componentInstance.model.set({ password: 'abcdefg1' });
    await settle(fixture);
    expect(error('all')).toBeNull();
    done();
  });

  it("a person's pick clears the error; with no submit, the error waits for a touch and a change", async () => {
    const { fixture, frame, done } = await render(FourWays);
    const box = frame('formControl');
    await pickInSelect(box, 'Beta', () => settle(fixture));
    await settle(fixture);
    expect(box.querySelector('[data-part="field-error"]')).toBeNull();
    fixture.componentInstance.reactive.markAsTouched();
    fixture.componentInstance.reactive.setValue(null);
    await settle(fixture);
    expect(box.querySelector('[data-part="field-error"]')?.textContent?.trim(), 'touched and changed, now empty').toBe('Required');
    done();
  });

  it('a native input joins by the directive: the label names it, its own description is kept, the clear empties it', async () => {
    const { fixture, frame, done } = await render(Natives);
    const own = frame('own').querySelector('input')!;
    const hint = frame('own').querySelector('[data-part="field-hint"]')!;
    expect(own.getAttribute('aria-describedby')).toBe(`note-help ${hint.id}`);
    const reactive = frame('reactive').querySelector('input')!;
    expect(frame('reactive').querySelector('label')!.getAttribute('for')).toBe(reactive.id);
    expect(reactive.getAttribute('aria-required')).toBe('true');
    frame('reactive').querySelector<HTMLButtonElement>('[data-testid="name-clear"]')!.click();
    await settle(fixture);
    expect(fixture.componentInstance.name.value).toBe('');
    expect(document.activeElement).toBe(reactive);
    reactive.dispatchEvent(new Event('blur'));
    fixture.componentInstance.name.markAsTouched();
    await settle(fixture);
    expect(frame('reactive').querySelector('[data-testid="name-error"]')?.textContent?.trim()).toBe('Required');
    expect(reactive.getAttribute('aria-invalid')).toBe('true');
    done();
  });

  it('its box says what a stylesheet needs: required, empty and invalid, each a mark that comes and goes with the control', async () => {
    const { fixture, frame, done } = await render(Natives);
    const marks = (id: string) => {
      const box = frame(id).querySelector('[data-part="field"]')!;
      return ['data-required', 'data-empty', 'data-invalid'].map((mark) => box.hasAttribute(mark));
    };
    expect(marks('reactive'), 'required, and it holds Ada').toEqual([true, false, false]);
    expect(marks('own'), 'not required, and it holds a value').toEqual([false, false, false]);
    const name = fixture.componentInstance.name;
    name.setValue('');
    await settle(fixture);
    expect(marks('reactive'), 'required and empty, and nobody has been in it').toEqual([true, true, false]);
    name.markAsTouched();
    name.markAsDirty();
    await settle(fixture);
    expect(marks('reactive'), 'its error shows').toEqual([true, true, true]);
    done();
  });

  it('the label stands above the control unless the field is horizontal: then the box is two columns, and all but the label is in the second', async () => {
    const { fixture, frame, done } = await render(Natives);
    const piece = (id: string, part: string) => frame(id).querySelector(`[data-part="${part}"]`)!;
    const second = (id: string, part: string) => piece(id, part).classList.contains('sm:col-start-2');
    expect([piece('reactive', 'field').getAttribute('data-orientation'), second('reactive', 'field-control')]).toEqual(['vertical', false]);
    expect(piece('beside', 'field').getAttribute('data-orientation')).toBe('horizontal');
    expect(piece('beside', 'field').className).toContain('sm:grid-cols-[var(--nas-field-label-width,10rem)_minmax(0,1fr)]');
    expect(piece('beside', 'field-label').classList.contains('sm:col-start-1')).toBe(true);
    expect(['field-control', 'field-hint'].map((part) => second('beside', part))).toEqual([true, true]);
    fixture.componentInstance.size.set('sm');
    fixture.componentInstance.state.set('loading');
    await settle(fixture);
    expect(piece('beside', 'field').classList.contains('sm:grid'), 'a small field is a grid from the breakpoint up').toBe(true);
    expect(
      ['flex', 'flex-col', 'gap-1'].every((name) => piece('beside', 'field').classList.contains(name)),
      'and keeps its own classes',
    ).toBe(true);
    expect(piece('beside', 'field-label').classList.contains('font-medium')).toBe(true);
    expect(second('beside', 'field-loading')).toBe(true);
    done();
  });

  it("the loading placeholder is a control's height: ten of daisyUI's field size, eight in a small field", async () => {
    const { fixture, frame, done } = await render(Natives);
    fixture.componentInstance.state.set('loading');
    await settle(fixture);
    const placeholder = (id: string) => frame(id).querySelector('[data-part="field-loading"]')!;
    expect(placeholder('states').classList.contains('h-[calc(var(--size-field,0.25rem)*10)]')).toBe(true);
    fixture.componentInstance.size.set('sm');
    await settle(fixture);
    expect(placeholder('beside').classList.contains('h-[calc(var(--size-field,0.25rem)*8)]')).toBe(true);
    done();
  });

  it('a disabled field gives its reasons beside it, and they describe it', async () => {
    const { frame, done } = await render(Natives);
    const box = frame('locked');
    const reasons = box.querySelector('[data-part="field-reasons"]');
    expect(reasons?.textContent).toContain('Codes are set by the registry');
    expect(box.querySelector('input')!.getAttribute('aria-describedby')?.split(' ')).toContain(reasons!.id);
    done();
  });

  it('draws each state: loading a placeholder, preview and read-only the value as printed, preview with no required mark', async () => {
    const { fixture, frame, done } = await render(Natives);
    const box = () => frame('states');
    const set = async (state: 'editable' | 'loading' | 'preview' | 'read-only') => {
      fixture.componentInstance.state.set(state);
      await settle(fixture);
    };
    expect(box().querySelector('[data-part="field-required"]')).not.toBeNull();
    await set('loading');
    expect(box().querySelector('[data-part="field-loading"]')).not.toBeNull();
    expect(box().querySelector('[data-part="field-control"]')!.classList.contains('hidden')).toBe(true);
    await set('preview');
    expect(box().querySelector('[data-part="field-text"]')?.textContent).toBe('Ada');
    expect(box().querySelector('[data-part="field-required"]')).toBeNull();
    await set('read-only');
    expect(box().querySelector('[data-part="field-text"]')?.textContent).toBe('Ada');
    expect(box().querySelector('label')!.classList.contains('text-base-content/70')).toBe(true);
    done();
  });

  it("a host's own control joins by the interface: its error in its own words, its button named by the label", async () => {
    const { frame, done } = await render(OwnControl);
    const box = frame('stars');
    expect(box.querySelector('label')!.getAttribute('for')).toBe('stars-button');
    expect(box.querySelector('[data-part="field-error"]')?.textContent?.trim()).toBe('Give at least one star');
    done();
  });

  it('a required control nobody has been in says nothing is wrong; submitted, it says so with its error', async () => {
    const { fixture, frame, done } = await render(RequiredAmount);
    const box = () => frame('price').querySelector('input')!;
    expect(box().getAttribute('aria-invalid')).toBeNull();
    fixture.componentInstance.submitted.set(true);
    await settle(fixture);
    expect(box().getAttribute('aria-invalid')).toBe('true');
    expect(frame('price').querySelector('[data-part="field-error"]')?.textContent?.trim()).toBe('Required');
    done();
  });

  it("a reactive form's reset takes the error away with the value", async () => {
    const { fixture, frame, done } = await render(RequiredAmount);
    const box = frame('price').querySelector('input')!;
    const type = async (text: string) => {
      box.focus();
      box.value = text;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(fixture);
    };
    await type('5');
    await type('');
    box.blur();
    await settle(fixture);
    expect(frame('price').querySelector('[data-part="field-error"]'), 'emptied and left').not.toBeNull();
    fixture.componentInstance.price.reset();
    await settle(fixture);
    expect(frame('price').querySelector('[data-part="field-error"]')).toBeNull();
    expect(box.getAttribute('aria-invalid')).toBeNull();
    done();
  });

  it('a box a person cannot change offers no clear button; one that opens again does', async () => {
    const { fixture, el, done } = await render(Locked);
    const clears = () => [...el.querySelectorAll('[data-part="field-clear"]')].map((button) => button.getAttribute('data-testid'));
    expect(clears()).toEqual([]);
    fixture.componentInstance.locked.set(false);
    await settle(fixture);
    expect(clears()).toEqual(['plain-clear']);
    done();
  });

  it("a value of several lines is drawn with its line breaks: a text area's lines, and a list's items one a line", async () => {
    const { frame, done } = await render(Lines);
    const text = (id: string) => frame(id).querySelector<HTMLElement>('[data-part="field-text"]')!;
    expect(text('address').textContent).toBe('12 Harbor Road\nElm Crossing');
    expect(text('steps').textContent).toBe('One\nTwo');
    for (const id of ['address', 'steps']) {
      expect(text(id).classList.contains('whitespace-pre-line'), `${id}: the breaks are kept, the runs of spaces are not`).toBe(true);
    }
    done();
  });

  it("a host's control of several checkboxes: its group is what the label names and the hint describes, and the label points at no one box", async () => {
    const { frame, done } = await render(OwnGroup);
    const box = frame('days');
    const group = box.querySelector('[role="group"]')!;
    const label = box.querySelector<HTMLLabelElement>('[data-part="field-label"]')!;
    expect(group.getAttribute('aria-labelledby')).toBe(label.id);
    expect(group.getAttribute('aria-describedby')).toBe(box.querySelector('[data-part="field-hint"]')!.id);
    expect(label.hasAttribute('for')).toBe(false);
    expect(box.querySelector('input')!.hasAttribute('aria-describedby'), 'the hint is said once, on the group').toBe(false);
    done();
  });

  it('a preview follows a record that loads after it, and a password shows as dots', async () => {
    const { fixture, frame, done } = await render(Late);
    const text = (id: string) => frame(id).querySelector('[data-part="field-text"]')?.textContent;
    expect([text('signal'), text('plain'), text('choice'), text('password')]).toEqual(['', '', '', '']);
    fixture.componentInstance.record.set({ name: 'Ada' });
    fixture.componentInstance.plans.set(['Monthly', 'Yearly']);
    await settle(fixture);
    expect([text('signal'), text('plain'), text('choice'), text('password')]).toEqual(['Ada', 'Ada', 'Monthly', '••••••••']);
    done();
  });

  it('the label names a tree, a list or a range as a whole, and a press on it goes to the control', async () => {
    const { frame, done } = await render(Several);
    const targets = { tree: '[role="tree"]', list: 'ul', range: '[role="group"]' };
    for (const [id, selector] of Object.entries(targets)) {
      const label = frame(id).querySelector<HTMLLabelElement>('[data-part="field-label"]')!;
      expect(frame(id).querySelector(selector)!.getAttribute('aria-labelledby'), id).toBe(label.id);
      expect(label.hasAttribute('for'), id).toBe(false);
      label.click();
      expect(frame(id).querySelector('[data-part="field-control"]')!.contains(document.activeElement), id).toBe(true);
    }
    const describedBy = (id: string, selector: string) => frame(id).querySelector(selector)!.getAttribute('aria-describedby');
    const hint = (id: string) => frame(id).querySelector('[data-part="field-hint"]')!.id;
    expect(describedBy('tree', '[role="tree"]')).toBe(hint('tree'));
    expect(describedBy('list', 'textarea'), 'a list is described on the box a person is in').toBe(hint('list'));
    expect(describedBy('range', '[role="group"]'), 'a group as a whole').toBe(hint('range'));
    done();
  });

  it("a list's hint stays with its first box as the items move", async () => {
    const { fixture, frame, done } = await render(Several);
    const described = () => [...frame('list').querySelectorAll('textarea')].map((box) => [box.value, box.hasAttribute('aria-describedby')]);
    expect(described()).toEqual([
      ['One', true],
      ['Two', false],
    ]);
    frame('list')
      .querySelector('textarea')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(described()).toEqual([
      ['Two', true],
      ['One', false],
    ]);
    done();
  });

  it('radio buttons: the frame is their group, named, described, required and invalid as one', async () => {
    const { fixture, frame, done } = await render(Ticks);
    const box = frame('plan');
    const group = box.querySelector('[role="radiogroup"]')!;
    const radios = [...group.querySelectorAll('input')];
    expect(radios).toHaveLength(2);
    expect(group.getAttribute('aria-labelledby')).toBe(box.querySelector('[data-part="field-label"]')!.id);
    expect(group.getAttribute('aria-describedby')).toBe(box.querySelector('[data-part="field-hint"]')!.id);
    expect([group.getAttribute('aria-required'), group.getAttribute('aria-invalid')]).toEqual(['true', null]);
    box.querySelector<HTMLElement>('[data-part="field-label"]')!.click();
    expect(document.activeElement, 'a press on the label goes to the set').toBe(radios[0]);
    expect(radios[0]!.checked, 'and ticks nothing').toBe(false);
    fixture.componentInstance.submitted.set(true);
    await settle(fixture);
    const error = box.querySelector('[data-part="field-error"]')!;
    expect(error.textContent?.trim()).toBe('Required');
    expect(group.getAttribute('aria-invalid')).toBe('true');
    expect(group.getAttribute('aria-describedby')?.split(' ')).toContain(error.id);
    for (const radio of radios) expect([radio.getAttribute('aria-invalid'), radio.getAttribute('aria-required')]).toEqual([null, null]);
    radios[1]!.click();
    await settle(fixture);
    expect(fixture.componentInstance.model().plan).toBe('yearly');
    expect(box.querySelector('[data-part="field-error"]')).toBeNull();
    done();
  });

  it('a checkbox: the label names it beside its own words, and its error describes it', async () => {
    const { fixture, frame, done } = await render(Ticks);
    fixture.componentInstance.submitted.set(true);
    await settle(fixture);
    const box = frame('terms').querySelector('input')!;
    expect([...box.labels!].map((label) => label.textContent?.trim())).toEqual(['Terms*', 'I accept the terms']);
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(frame('terms').querySelector('[data-part="field-error"]')?.textContent?.trim()).toBe('Accept the terms to go on');
    done();
  });

  it('a preview prints what is ticked in its own words', async () => {
    const { fixture, frame, done } = await render(Ticks);
    fixture.componentInstance.model.set({ plan: 'yearly', terms: true, archive: true });
    fixture.componentInstance.state.set('preview');
    await settle(fixture);
    const text = (id: string) => frame(id).querySelector('[data-part="field-text"]')?.textContent;
    expect([text('plan'), text('terms'), text('toggle')]).toEqual(['Yearly', 'I accept the terms', 'true']);
    done();
  });
});

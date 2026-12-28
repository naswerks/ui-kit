import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  provideZonelessChangeDetection,
  resource,
  signal,
  viewChildren,
  type Type,
} from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormArray, FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormField, disabled, form, hidden, readonly, required, validate, validateAsync, type SchemaPath } from '@angular/forms/signals';
import type { NasValueControl } from '@naswerks/ui-kit/core';
import { NasBulletList } from '@naswerks/ui-kit/forms/bullet-list';
import { NasCalendar, NasCalendarRange } from '@naswerks/ui-kit/forms/calendar';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import { NasControlState, type NasOption } from '@naswerks/ui-kit/forms/common';
import { NasConfigField, type NasConfigFieldModel, type NasConfigValue } from '@naswerks/ui-kit/forms/config-field';
import { NasDateRange, type NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';
import { NasMoneyBox } from '@naswerks/ui-kit/forms/money-box';
import { NasNumberBox } from '@naswerks/ui-kit/forms/number-box';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasTree, type NasTreeNode } from '@naswerks/ui-kit/lists/tree';
import { pickInSelect, toggleInMultiSelect } from '@naswerks/ui-kit/testing';

/*
 * Every value control, bound each way a host binds a form control: signal forms ([formField]), a reactive FormControl,
 * [(ngModel)] and [(value)], and inside a reactive form by name in a group (formControlName) and by index in an array of the group
 * (formArrayName). A value the program sets, through any of them, is never reported as a change; a person's pick is reported once
 * and reaches the binding. Under signal forms, every rule a field carries reaches the control; in a reactive form, so do the form
 * control's disable() and reset().
 */

const OPTIONS: NasOption<string>[] = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' },
  { value: 'gamma', label: 'Gamma' },
];
const MODE: NasConfigFieldModel = {
  name: 'mode',
  label: 'Mode',
  kind: 'choice',
  value: null,
  choices: OPTIONS.map((o) => ({ value: o.value, label: o.label })),
  required: true,
};
const NODES: NasTreeNode[] = OPTIONS.map((o) => ({ key: o.value, label: o.label }));
/** A date range with both ends open: the date range's empty value. */
const OPEN: NasDateRangeValue = { from: null, to: null };

const BINDINGS = ['formField', 'formControl', 'ngModel', 'value'] as const;
type Binding = (typeof BINDINGS)[number];

/** The two places of a reactive form a control is driven in: by name in the group, and at index 1 of the group's array. */
const PLACES = ['group', 'array'] as const;
type Place = (typeof PLACES)[number];
/** Each place's box in the page and name among what was reported, and its control's place among the three drawn. */
const SPOTS = { group: { key: 'group', at: 0 }, array: { key: 'array1', at: 2 } } as const;

/** Settles a render, the engine's deferred popup and the overlay it opens included. */
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((done) => setTimeout(done, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

/** Whether two values hold the same data. */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Whether a value picks nothing: null, no text, no items, or a range with both ends open. */
const nothing = (value: unknown) => value === null || value === '' || same(value, []) || same(value, OPEN);

/** What a host hears, per binding: each change the control reports, and each touch. */
class Heard {
  readonly said: Record<Binding, string[]> = { formField: [], formControl: [], ngModel: [], value: [] };
  note(binding: Binding, what: string): void {
    this.said[binding].push(what);
  }
}

/** A host of one control four times, once per binding, each heard. */
@Directive()
abstract class FourBase<V> {
  readonly options = OPTIONS;
  readonly mode = MODE;
  readonly nodes = NODES;
  readonly counts = new Heard();
  readonly model;
  readonly f;
  readonly reactive;
  readonly plain;
  readonly bound;
  readonly controls = viewChildren(NasControlState);

  constructor(empty: V) {
    this.model = signal({ v: empty });
    this.f = form(this.model);
    this.reactive = new FormControl<V>(empty, { nonNullable: true });
    this.plain = signal<V>(empty);
    this.bound = signal<V>(empty);
  }

  /** Sets a value from code, through one binding. */
  set(binding: Binding, value: V): void {
    if (binding === 'formField') this.model.set({ v: value });
    else if (binding === 'formControl') this.reactive.setValue(value);
    else if (binding === 'ngModel') this.plain.set(value);
    else this.bound.set(value);
  }

  /** The value one binding holds now. */
  held(binding: Binding): V {
    return { formField: this.model().v, formControl: this.reactive.value, ngModel: this.plain(), value: this.bound() }[binding];
  }
}

/** A host of one control under signal forms, its field carrying every rule. */
@Directive()
abstract class RulesBase<V> {
  readonly options = OPTIONS;
  readonly mode = MODE;
  readonly nodes = NODES;
  touches = 0;
  readonly off = signal<string | false>(false);
  readonly locked = signal(false);
  readonly gone = signal(false);
  readonly checking = signal(false);
  readonly model;
  readonly f;
  readonly controls = viewChildren(NasControlState);

  constructor(empty: V) {
    this.model = signal({ v: empty });
    this.f = form(this.model, (p) => {
      const v = p.v as unknown as SchemaPath<V>;
      required(v);
      // An empty list and an open range are values to signal forms' required; a choice of none fails this rule, for every control alike.
      validate(v, ({ value }) => (nothing(value()) ? { kind: 'nothing-picked', message: 'Pick one' } : undefined));
      disabled(v, () => this.off());
      readonly(v, () => this.locked());
      hidden(v, () => this.gone());
      validateAsync(v, {
        params: () => (this.checking() ? 'check' : undefined),
        factory: (params) => resource({ params, loader: () => new Promise<null>(() => undefined) }),
        onSuccess: () => undefined,
        onError: () => undefined,
      });
    });
  }
}

/**
 * A host of one control three times in a reactive form: by name in a group, and by index in an array of two inside the group. Each
 * form control starts with the control's empty value and takes null on a reset, as a form control does unless it is made otherwise.
 */
@Directive()
abstract class ReactiveBase {
  readonly options = OPTIONS;
  readonly mode = MODE;
  readonly nodes = NODES;
  /** What each control reported, by its box: `group`, `array0` and `array1`. */
  readonly said: Record<string, string[]> = { group: [], array0: [], array1: [] };
  readonly empty;
  readonly named;
  readonly first;
  readonly second;
  readonly list;
  readonly group;
  readonly controls = viewChildren(NasControlState);

  constructor(empty: unknown) {
    this.empty = empty;
    this.named = new FormControl<unknown>(empty);
    this.first = new FormControl<unknown>(empty);
    this.second = new FormControl<unknown>(empty);
    this.list = new FormArray([this.first, this.second]);
    this.group = new FormGroup({ v: this.named, list: this.list });
  }

  note(box: string, what: string): void {
    this.said[box]!.push(what);
  }

  /** The form control a place binds. */
  at(place: Place): FormControl<unknown> {
    return place === 'group' ? this.named : this.second;
  }
}

@Component({
  imports: [NasSelect, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-select
        label="Pick"
        [options]="options"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-select
        label="Pick"
        [options]="options"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-select
        label="Pick"
        [options]="options"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-select
        label="Pick"
        [options]="options"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourSelect extends FourBase<string | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasSelect, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField">
    <nas-select label="Pick" [options]="options" [formField]="f.v" (touch)="touches = touches + 1" />
  </div>`,
})
class RulesSelect extends RulesBase<string | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasSelect, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-select
        label="Pick"
        [options]="options"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-select
            label="Pick"
            [options]="options"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveSelect extends ReactiveBase {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasMultiSelect, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-multi-select
        label="Pick"
        [options]="options"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-multi-select
        label="Pick"
        [options]="options"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-multi-select
        label="Pick"
        [options]="options"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-multi-select
        label="Pick"
        [options]="options"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourMultiSelect extends FourBase<readonly string[]> {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasMultiSelect, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField">
    <nas-multi-select label="Pick" [options]="options" [formField]="f.v" (touch)="touches = touches + 1" />
  </div>`,
})
class RulesMultiSelect extends RulesBase<readonly string[]> {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasMultiSelect, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-multi-select
        label="Pick"
        [options]="options"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-multi-select
            label="Pick"
            [options]="options"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveMultiSelect extends ReactiveBase {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasCombobox, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-combobox
        label="Pick"
        [options]="options"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-combobox
        label="Pick"
        [options]="options"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-combobox
        label="Pick"
        [options]="options"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-combobox
        label="Pick"
        [options]="options"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourCombobox extends FourBase<string> {
  constructor() {
    super('');
  }
}

@Component({
  imports: [NasCombobox, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField">
    <nas-combobox label="Pick" [options]="options" [formField]="f.v" (touch)="touches = touches + 1" />
  </div>`,
})
class RulesCombobox extends RulesBase<string> {
  constructor() {
    super('');
  }
}

@Component({
  imports: [NasCombobox, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-combobox
        label="Pick"
        [options]="options"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-combobox
            label="Pick"
            [options]="options"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveCombobox extends ReactiveBase {
  constructor() {
    super('');
  }
}

@Component({
  imports: [NasConfigField, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-config-field
        [field]="mode"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-config-field
        [field]="mode"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-config-field
        [field]="mode"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-config-field
        [field]="mode"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourConfigField extends FourBase<NasConfigValue> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasConfigField, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField"><nas-config-field [field]="mode" [formField]="f.v" (touch)="touches = touches + 1" /></div>`,
})
class RulesConfigField extends RulesBase<NasConfigValue> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasConfigField, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-config-field
        [field]="mode"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-config-field
            [field]="mode"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveConfigField extends ReactiveBase {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasDateRange, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-date-range
        label="Pick"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-date-range
        label="Pick"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-date-range
        label="Pick"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-date-range
        label="Pick"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourDateRange extends FourBase<NasDateRangeValue> {
  constructor() {
    super(OPEN);
  }
}

@Component({
  imports: [NasDateRange, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField"><nas-date-range label="Pick" [formField]="f.v" (touch)="touches = touches + 1" /></div>`,
})
class RulesDateRange extends RulesBase<NasDateRangeValue> {
  constructor() {
    super(OPEN);
  }
}

@Component({
  imports: [NasDateRange, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-date-range
        label="Pick"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-date-range
            label="Pick"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveDateRange extends ReactiveBase {
  constructor() {
    super(OPEN);
  }
}

@Component({
  imports: [NasMoneyBox, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-money-box
        label="Pick"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-money-box
        label="Pick"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-money-box
        label="Pick"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-money-box
        label="Pick"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourMoneyBox extends FourBase<number | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasMoneyBox, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField"><nas-money-box label="Pick" [formField]="f.v" (touch)="touches = touches + 1" /></div>`,
})
class RulesMoneyBox extends RulesBase<number | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasMoneyBox, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-money-box
        label="Pick"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-money-box
            label="Pick"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveMoneyBox extends ReactiveBase {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasNumberBox, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-number-box
        label="Pick"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-number-box
        label="Pick"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-number-box
        label="Pick"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-number-box
        label="Pick"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourNumberBox extends FourBase<number | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasNumberBox, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField"><nas-number-box label="Pick" [formField]="f.v" (touch)="touches = touches + 1" /></div>`,
})
class RulesNumberBox extends RulesBase<number | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasNumberBox, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-number-box
        label="Pick"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-number-box
            label="Pick"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveNumberBox extends ReactiveBase {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasBulletList, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-bullet-list
        label="Pick"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-bullet-list
        label="Pick"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-bullet-list
        label="Pick"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-bullet-list
        label="Pick"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourBulletList extends FourBase<readonly string[]> {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasBulletList, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField"><nas-bullet-list label="Pick" [formField]="f.v" (touch)="touches = touches + 1" /></div>`,
})
class RulesBulletList extends RulesBase<readonly string[]> {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasBulletList, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-bullet-list
        label="Pick"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-bullet-list
            label="Pick"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveBulletList extends ReactiveBase {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasTree, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-tree
        checkable
        label="Pick"
        [nodes]="nodes"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-tree
        checkable
        label="Pick"
        [nodes]="nodes"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-tree
        checkable
        label="Pick"
        [nodes]="nodes"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-tree
        checkable
        label="Pick"
        [nodes]="nodes"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourTree extends FourBase<readonly string[]> {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasTree, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField">
    <nas-tree checkable label="Pick" [nodes]="nodes" [formField]="f.v" (touch)="touches = touches + 1" />
  </div>`,
})
class RulesTree extends RulesBase<readonly string[]> {
  constructor() {
    super([]);
  }
}

@Component({
  imports: [NasTree, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-tree
        checkable
        label="Pick"
        [nodes]="nodes"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-tree
            checkable
            label="Pick"
            [nodes]="nodes"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveTree extends ReactiveBase {
  constructor() {
    super([]);
  }
}

/** A calendar's day, by its date. */
const day = (scope: HTMLElement, iso: string) => scope.querySelector(`[data-day="${iso}"]`) as HTMLElement;
/** The day of a calendar that holds its tab stop: the element a person uses. */
const stop = (scope: HTMLElement) => scope.querySelector('[data-part="calendar-day"][tabindex="0"]') as HTMLElement;

@Component({
  imports: [NasCalendar, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-calendar
        label="Pick"
        month="2026-03"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-calendar
        label="Pick"
        month="2026-03"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-calendar
        label="Pick"
        month="2026-03"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-calendar
        label="Pick"
        month="2026-03"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourCalendar extends FourBase<string | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasCalendar, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField">
    <nas-calendar label="Pick" month="2026-03" [formField]="f.v" (touch)="touches = touches + 1" />
  </div>`,
})
class RulesCalendar extends RulesBase<string | null> {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasCalendar, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-calendar
        label="Pick"
        month="2026-03"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-calendar
            label="Pick"
            month="2026-03"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveCalendar extends ReactiveBase {
  constructor() {
    super(null);
  }
}

@Component({
  imports: [NasCalendarRange, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <div data-binding="formField">
      <nas-calendar-range
        label="Pick"
        month="2026-03"
        [formField]="f.v"
        (committed)="counts.note('formField', 'committed')"
        (typing)="counts.note('formField', 'typing')"
        (touch)="counts.note('formField', 'touch')"
      />
    </div>
    <div data-binding="formControl">
      <nas-calendar-range
        label="Pick"
        month="2026-03"
        [formControl]="reactive"
        (committed)="counts.note('formControl', 'committed')"
        (typing)="counts.note('formControl', 'typing')"
        (touch)="counts.note('formControl', 'touch')"
      />
    </div>
    <div data-binding="ngModel">
      <nas-calendar-range
        label="Pick"
        month="2026-03"
        [(ngModel)]="plain"
        (committed)="counts.note('ngModel', 'committed')"
        (typing)="counts.note('ngModel', 'typing')"
        (touch)="counts.note('ngModel', 'touch')"
      />
    </div>
    <div data-binding="value">
      <nas-calendar-range
        label="Pick"
        month="2026-03"
        [(value)]="bound"
        (committed)="counts.note('value', 'committed')"
        (typing)="counts.note('value', 'typing')"
        (touch)="counts.note('value', 'touch')"
      />
    </div>`,
})
class FourCalendarRange extends FourBase<NasDateRangeValue> {
  constructor() {
    super(OPEN);
  }
}

@Component({
  imports: [NasCalendarRange, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div data-binding="formField">
    <nas-calendar-range label="Pick" month="2026-03" [formField]="f.v" (touch)="touches = touches + 1" />
  </div>`,
})
class RulesCalendarRange extends RulesBase<NasDateRangeValue> {
  constructor() {
    super(OPEN);
  }
}

@Component({
  imports: [NasCalendarRange, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <form [formGroup]="group">
    <div data-binding="group">
      <nas-calendar-range
        label="Pick"
        month="2026-03"
        formControlName="v"
        (committed)="note('group', 'committed')"
        (typing)="note('group', 'typing')"
        (touch)="note('group', 'touch')"
      />
    </div>
    <div formArrayName="list">
      @for (item of list.controls; track item; let i = $index) {
        <div [attr.data-binding]="'array' + i">
          <nas-calendar-range
            label="Pick"
            month="2026-03"
            [formControlName]="i"
            (committed)="note('array' + i, 'committed')"
            (typing)="note('array' + i, 'typing')"
            (touch)="note('array' + i, 'touch')"
          />
        </div>
      }
    </div>
  </form>`,
})
class ReactiveCalendarRange extends ReactiveBase {
  constructor() {
    super(OPEN);
  }
}

/** Each control with plain attributes, which must compile and reach it. */
@Component({
  imports: [
    NasSelect,
    NasMultiSelect,
    NasCombobox,
    NasConfigField,
    NasDateRange,
    NasMoneyBox,
    NasNumberBox,
    NasBulletList,
    NasTree,
    NasCalendar,
    NasCalendarRange,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <nas-select label="Pick" [options]="options" required disabled />
    <nas-multi-select label="Pick" [options]="options" required disabled />
    <nas-combobox label="Pick" [options]="options" required disabled />
    <nas-config-field [field]="mode" required disabled />
    <nas-date-range label="Pick" required disabled />
    <nas-money-box label="Pick" required disabled />
    <nas-number-box label="Pick" required disabled />
    <nas-bullet-list label="Pick" required disabled />
    <nas-tree checkable label="Pick" [nodes]="nodes" required disabled />
    <nas-calendar label="Pick" required disabled />
    <nas-calendar-range label="Pick" required disabled />`,
})
class PlainAttributes {
  readonly options = OPTIONS;
  readonly mode = MODE;
  readonly nodes = NODES;
  readonly controls = viewChildren(NasControlState);
}

interface Case {
  readonly name: string;
  readonly four: Type<FourBase<unknown>>;
  readonly rules: Type<RulesBase<unknown>>;
  readonly reactive: Type<ReactiveBase>;
  /** A value the program sets. */
  readonly program: unknown;
  /** A person's pick, in one binding's box, and the value it leaves. */
  pick(scope: HTMLElement, fixture: ComponentFixture<unknown>): Promise<void>;
  readonly picked: unknown;
  /** The value the control holds now. */
  valueOf(control: NasControlState): unknown;
  /** The element a person uses: the trigger, the text box or the tree, which carries the control's ARIA state. */
  used(scope: HTMLElement): HTMLElement;
  /** Whether that element says it is busy while a check runs. */
  readonly busy: boolean;
  /** A text the control takes as a person's change, through its `writeValueText`. */
  readonly text: string;
}

const trigger = (scope: HTMLElement) => scope.querySelector('[role="combobox"]') as HTMLElement;
const part =
  (name: string) =>
  (scope: HTMLElement): HTMLElement =>
    scope.querySelector(`[data-part="${name}"]`) as HTMLElement;
/** Focus leaves a control for nowhere inside it. */
const leave = (element: HTMLElement) => element.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));

const CASES: Case[] = [
  {
    name: 'NasSelect',
    four: FourSelect,
    rules: RulesSelect,
    reactive: ReactiveSelect,
    program: 'beta',
    pick: (scope, fixture) => pickInSelect(scope, 'Alpha', () => settle(fixture)),
    picked: 'alpha',
    valueOf: (c) => (c as NasSelect).value(),
    used: trigger,
    busy: true,
    text: 'Alpha',
  },
  {
    name: 'NasMultiSelect',
    four: FourMultiSelect,
    rules: RulesMultiSelect,
    reactive: ReactiveMultiSelect,
    program: ['beta'],
    pick: (scope, fixture) => toggleInMultiSelect(scope, 'Alpha', () => settle(fixture)),
    picked: ['alpha'],
    valueOf: (c) => (c as NasMultiSelect).value(),
    used: trigger,
    busy: true,
    text: 'Alpha',
  },
  {
    name: 'NasCombobox',
    four: FourCombobox,
    rules: RulesCombobox,
    reactive: ReactiveCombobox,
    program: 'beta',
    pick: async (scope, fixture) => {
      const field = scope.querySelector('input') as HTMLInputElement;
      field.focus();
      field.value = 'al';
      field.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'al', inputType: 'insertText' }));
      await settle(fixture);
      const rows = [...document.querySelectorAll('[data-part="combobox-list"] [role="option"]')] as HTMLElement[];
      rows.find((r) => r.textContent?.includes('Alpha'))!.click();
      await settle(fixture);
    },
    picked: 'alpha',
    valueOf: (c) => (c as NasCombobox).value(),
    used: trigger,
    busy: false,
    text: 'Alpha',
  },
  {
    name: 'NasConfigField',
    four: FourConfigField,
    rules: RulesConfigField,
    reactive: ReactiveConfigField,
    program: 'beta',
    pick: (scope, fixture) => pickInSelect(scope, 'Alpha', () => settle(fixture)),
    picked: 'alpha',
    valueOf: (c) => (c as NasConfigField).value(),
    used: trigger,
    busy: false,
    text: 'Alpha',
  },
  {
    name: 'NasDateRange',
    four: FourDateRange,
    rules: RulesDateRange,
    reactive: ReactiveDateRange,
    program: { from: '2026-02-01', to: '2026-02-02' },
    // A date typed into the To box, then the box settling on it.
    pick: async (scope, fixture) => {
      const to = part('date-range-to')(scope) as HTMLInputElement;
      to.value = '2026-03-31';
      to.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(fixture);
      to.dispatchEvent(new Event('change', { bubbles: true }));
    },
    picked: { from: null, to: '2026-03-31' },
    valueOf: (c) => (c as NasDateRange).value(),
    used: part('date-range-from'),
    busy: true,
    text: '2026-03-01/2026-03-31',
  },
  {
    name: 'NasMoneyBox',
    four: FourMoneyBox,
    rules: RulesMoneyBox,
    reactive: ReactiveMoneyBox,
    program: 12.5,
    // An amount typed into the box, then the box left.
    pick: async (scope, fixture) => {
      const box = part('money-box')(scope) as HTMLInputElement;
      box.focus();
      box.value = '42';
      box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      await settle(fixture);
      leave(box);
    },
    picked: 42,
    valueOf: (c) => (c as NasMoneyBox).value(),
    used: part('money-box'),
    busy: true,
    text: '42',
  },
  {
    name: 'NasNumberBox',
    four: FourNumberBox,
    rules: RulesNumberBox,
    reactive: ReactiveNumberBox,
    program: 12,
    // A number typed into the box, then the box left.
    pick: async (scope, fixture) => {
      const box = part('number-box')(scope) as HTMLInputElement;
      box.focus();
      box.value = '42';
      box.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }));
      await settle(fixture);
      leave(box);
    },
    picked: 42,
    valueOf: (c) => (c as NasNumberBox).value(),
    used: part('number-box'),
    busy: true,
    text: '42',
  },
  {
    name: 'NasBulletList',
    four: FourBulletList,
    rules: RulesBulletList,
    reactive: ReactiveBulletList,
    program: ['One', 'Two'],
    // A text typed into the first item, then the list left.
    pick: async (scope, fixture) => {
      const box = part('bullet-text')(scope) as HTMLTextAreaElement;
      box.focus();
      box.value = 'Alpha';
      box.dispatchEvent(new Event('input', { bubbles: true }));
      await settle(fixture);
      leave(box);
    },
    picked: ['Alpha'],
    valueOf: (c) => (c as NasBulletList).value(),
    used: part('bullet-text'),
    busy: false,
    text: 'Alpha',
  },
  {
    name: 'NasTree',
    four: FourTree,
    rules: RulesTree,
    reactive: ReactiveTree,
    program: ['beta'],
    pick: async (scope) => (scope.querySelector('[data-key="alpha"] [data-part="tree-check"]') as HTMLInputElement).click(),
    picked: ['alpha'],
    valueOf: (c) => (c as NasTree).value(),
    used: part('tree'),
    busy: true,
    text: 'Alpha',
  },
  {
    name: 'NasCalendar',
    four: FourCalendar,
    rules: RulesCalendar,
    reactive: ReactiveCalendar,
    program: '2026-03-10',
    pick: async (scope) => day(scope, '2026-03-17').click(),
    picked: '2026-03-17',
    valueOf: (c) => (c as NasCalendar).value(),
    used: stop,
    busy: false,
    text: '2026-03-17',
  },
  {
    name: 'NasCalendarRange',
    four: FourCalendarRange,
    rules: RulesCalendarRange,
    reactive: ReactiveCalendarRange,
    program: { from: '2026-03-02', to: '2026-03-06' },
    // A click on the start, then a click on the end.
    pick: async (scope, fixture) => {
      day(scope, '2026-03-09').click();
      await settle(fixture);
      day(scope, '2026-03-12').click();
    },
    picked: { from: '2026-03-09', to: '2026-03-12' },
    valueOf: (c) => (c as NasCalendarRange).value(),
    used: stop,
    busy: false,
    text: '2026-03-09/2026-03-12',
  },
];

const marks = (control: NasControlState) => {
  const own = control as unknown as { isTouched(): boolean; isDirty(): boolean };
  return [own.isTouched(), own.isDirty()];
};
/** A control as whatever acts on it by its element finds it: the path a person's change takes. */
const door = (control: NasControlState) => control as unknown as NasValueControl;

describe('every value control binds four ways and never reports a change the program made', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  for (const c of CASES) {
    describe(c.name, () => {
      async function render() {
        const fixture = TestBed.createComponent(c.four);
        await settle(fixture);
        const host = fixture.componentInstance;
        const box = (binding: Binding) =>
          (fixture.nativeElement as HTMLElement).querySelector(`[data-binding="${binding}"]`) as HTMLElement;
        const control = (binding: Binding) => host.controls()[BINDINGS.indexOf(binding)]!;
        return { fixture, host, box, control };
      }

      it('a value set from code, through each binding, reaches the control and is reported by none', async () => {
        const { fixture, host, control } = await render();
        for (const binding of BINDINGS) {
          host.set(binding, c.program);
          await settle(fixture);
          expect(c.valueOf(control(binding)), `${binding}: the control holds the value`).toEqual(c.program);
        }
        for (const binding of BINDINGS) expect(host.counts.said[binding], `${binding}: nothing reported`).toEqual([]);
      });

      it("a person's pick is reported once, as committed, and reaches each binding", async () => {
        const { fixture, host, box } = await render();
        for (const binding of BINDINGS) {
          await c.pick(box(binding), fixture);
          await settle(fixture);
          expect(host.held(binding), `${binding}: the binding holds the pick`).toEqual(c.picked);
          expect(
            host.counts.said[binding].filter((s) => s === 'committed'),
            `${binding}: one committed`,
          ).toEqual(['committed']);
        }
      });
    });
  }
});

describe('every value control binds in a reactive form, by name in a group and by index in an array', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  for (const c of CASES) {
    describe(c.name, () => {
      async function render(before: (host: ReactiveBase) => void = () => undefined) {
        const fixture = TestBed.createComponent(c.reactive);
        const host = fixture.componentInstance;
        before(host);
        await settle(fixture);
        const box = (place: Place) =>
          (fixture.nativeElement as HTMLElement).querySelector(`[data-binding="${SPOTS[place].key}"]`) as HTMLElement;
        const control = (place: Place) => host.controls()[SPOTS[place].at]!;
        const said = (place: Place) => host.said[SPOTS[place].key]!;
        return { fixture, host, box, control, said };
      }

      it('a value the form holds as the control is drawn reaches it, and so does one set later, reported by none', async () => {
        const { fixture, host, control } = await render((made) => made.first.setValue(c.program));
        expect(c.valueOf(host.controls()[1]!), 'held before the control was drawn').toEqual(c.program);
        for (const place of PLACES) {
          host.at(place).setValue(c.program);
          await settle(fixture);
          expect(c.valueOf(control(place)), `${place}: the control holds the value`).toEqual(c.program);
          expect([host.at(place).dirty, host.at(place).touched], `${place}: the form control is neither dirty nor touched`).toEqual([
            false,
            false,
          ]);
        }
        expect(host.said, 'nothing reported').toEqual({ group: [], array0: [], array1: [] });
      });

      it('a value the form sets while a person is in the control is not reported as they leave', async () => {
        const { fixture, host, box, control, said } = await render();
        for (const place of PLACES) {
          control(place).focus();
          await settle(fixture);
          host.at(place).setValue(c.program);
          await settle(fixture);
          leave(c.used(box(place)));
          await settle(fixture);
          expect(c.valueOf(control(place)), `${place}: the control holds the value`).toEqual(c.program);
          expect(
            said(place).filter((s) => s !== 'touch'),
            `${place}: neither typing nor committed`,
          ).toEqual([]);
        }
      });

      it("a person's pick reaches its own form control once, as committed, and no other", async () => {
        const { fixture, host, box, said } = await render();
        for (const place of PLACES) {
          const arrived: unknown[] = [];
          const listening = host.at(place).valueChanges.subscribe((value) => arrived.push(value));
          await c.pick(box(place), fixture);
          await settle(fixture);
          listening.unsubscribe();
          expect(host.at(place).value, `${place}: the form control holds the pick`).toEqual(c.picked);
          expect(
            arrived.filter((value) => same(value, c.picked)),
            `${place}: the pick arrives once`,
          ).toEqual([c.picked]);
          expect(
            said(place).filter((s) => s === 'committed'),
            `${place}: one committed`,
          ).toEqual(['committed']);
          expect(host.at(place).dirty, `${place}: the form control is dirty`).toBe(true);
        }
        expect([host.first.value, host.first.dirty, host.said['array0']], 'the other control of the array heard nothing').toEqual([
          host.empty,
          false,
          [],
        ]);
        expect(host.group.value).toEqual({ v: c.picked, list: [host.empty, c.picked] });
      });

      it('disable() on the form control disables the control, and enable() gives it back', async () => {
        const { fixture, host, control } = await render();
        for (const place of PLACES) {
          host.at(place).disable();
          await settle(fixture);
          expect([control(place).disabled(), door(control(place)).valueDisabled], `${place}: disabled`).toEqual([true, true]);
          expect(door(control(place)).writeValueText(c.text), `${place}: it takes no change`).toBe(false);
          host.at(place).enable();
          await settle(fixture);
          expect([control(place).disabled(), door(control(place)).valueDisabled], `${place}: enabled again`).toEqual([false, false]);
        }
        host.group.disable();
        await settle(fixture);
        expect(
          host.controls().map((each) => each.disabled()),
          'the whole form disabled',
        ).toEqual([true, true, true]);
        host.group.enable();
        await settle(fixture);
        expect(
          host.controls().map((each) => each.disabled()),
          'and enabled again',
        ).toEqual([false, false, false]);
      });

      it('reset() on the form control clears the control and its marks, and is reported by none', async () => {
        const { fixture, host, box, control, said } = await render();
        for (const place of PLACES) {
          await c.pick(box(place), fixture);
          await settle(fixture);
          const told = [...said(place)];
          expect([control(place).fieldStatus().displayText === '', control(place).dirty()], `${place}: picked, and dirty`).toEqual([
            false,
            true,
          ]);
          host.at(place).reset();
          await settle(fixture);
          expect(host.at(place).value, `${place}: the form control is empty`).toBeNull();
          expect(control(place).fieldStatus().displayText, `${place}: the control shows nothing`).toBe('');
          expect([control(place).dirty(), control(place).touched()], `${place}: neither dirty nor touched`).toEqual([false, false]);
          expect(said(place), `${place}: nothing reported`).toEqual(told);
        }
      });
    });
  }
});

describe('every value control takes the state a form gives it', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  for (const c of CASES) {
    describe(c.name, () => {
      async function render() {
        const fixture = TestBed.createComponent(c.rules);
        await settle(fixture);
        const host = fixture.componentInstance;
        return { fixture, host, scope: fixture.nativeElement as HTMLElement, control: host.controls()[0]! };
      }

      it('required, invalid, errors and name reach it, and its element says so', async () => {
        const { scope, control } = await render();
        expect(control.required()).toBe(true);
        expect(control.invalid()).toBe(true);
        expect(control.errors().map((e) => e.kind)).toContain('nothing-picked');
        expect(control.name()).not.toBe('');
        expect(c.used(scope).getAttribute('aria-required')).toBe('true');
      });

      it('disabled with its reason, readonly and hidden reach it', async () => {
        const { fixture, host, control } = await render();
        host.off.set('closed for the night');
        host.locked.set(true);
        host.gone.set(true);
        await settle(fixture);
        expect(control.disabled()).toBe(true);
        expect(control.disabledReasons().map((d) => d.message)).toEqual(['closed for the night']);
        expect(control.readonly()).toBe(true);
        expect(control.hidden()).toBe(true);
      });

      it('pending reaches it while a check runs, and its element is busy', async () => {
        const { fixture, host, scope, control } = await render();
        // A field's checks wait for its rules to pass: give it a value first.
        host.model.set({ v: c.program });
        host.checking.set(true);
        // A check that never ends keeps the page from settling, so this waits a turn rather than for stability.
        fixture.detectChanges();
        await new Promise((done) => setTimeout(done, 0));
        fixture.detectChanges();
        expect(control.pending()).toBe(true);
        if (c.busy) expect(c.used(scope).getAttribute('aria-busy')).toBe('true');
      });

      it('focus() focuses the element a person uses; focus leaving emits touch and marks the field touched', async () => {
        const { fixture, host, scope, control } = await render();
        control.focus();
        expect(document.activeElement).toBe(c.used(scope));
        leave(c.used(scope));
        await settle(fixture);
        expect(host.touches).toBe(1);
        const field = host.f as unknown as { v: () => { touched(): boolean } };
        expect(field.v().touched()).toBe(true);
        expect(control.touched()).toBe(true);
      });

      it('reset() clears what the control itself marked touched and dirty', async () => {
        // Bound by [(value)] alone, so touched and dirty are the control's own marks and no form's.
        const fixture = TestBed.createComponent(c.four);
        await settle(fixture);
        const scope = (fixture.nativeElement as HTMLElement).querySelector('[data-binding="value"]') as HTMLElement;
        const control = fixture.componentInstance.controls()[BINDINGS.indexOf('value')]!;
        control.focus();
        leave(c.used(scope));
        door(control).writeValueText(c.text);
        await settle(fixture);
        expect(marks(control)).toEqual([true, true]);
        control.reset();
        await settle(fixture);
        expect(marks(control)).toEqual([false, false]);
      });
    });
  }

  it('a plain required or disabled attribute compiles and reaches each control', async () => {
    const fixture = TestBed.createComponent(PlainAttributes);
    await settle(fixture);
    const controls = fixture.componentInstance.controls();
    expect(controls.length).toBe(11);
    for (const control of controls) expect([control.required(), control.disabled()]).toEqual([true, true]);
  });
});

import { ChangeDetectionStrategy, Component, Directive, PLATFORM_ID, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { NasFieldControl } from '@naswerks/ui-kit/core';
import { NasBulletList, NasBulletSlot } from '@naswerks/ui-kit/forms/bullet-list';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import { NasControlState } from '@naswerks/ui-kit/forms/common';
import { NasConfigField, type NasConfigFieldModel } from '@naswerks/ui-kit/forms/config-field';
import { NasDateRange } from '@naswerks/ui-kit/forms/date-range';
import { NasCalendar, NasCalendarRange } from '@naswerks/ui-kit/forms/calendar';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';
import { NasMoneyBox } from '@naswerks/ui-kit/forms/money-box';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasNumberBox } from '@naswerks/ui-kit/forms/number-box';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasTree } from '@naswerks/ui-kit/lists/tree';

/*
 * A field and each control of the kit. Whose error a control wears, in every place a page puts one: a field decides for the control it
 * reads, and for that one alone; any other says it is wrong once it is, and a person has been there. And the page a server sends, where
 * the field's label and hint are tied to the control before any script runs.
 */

const PARTS = [
  NasBulletList,
  NasBulletSlot,
  NasCombobox,
  NasConfigField,
  NasDateRange,
  NasCalendar,
  NasCalendarRange,
  NasField,
  NasFieldInput,
  NasMoneyBox,
  NasMultiSelect,
  NasNumberBox,
  NasSelect,
  NasTree,
  ReactiveFormsModule,
];

/** One control's state, as a form hands it: wrong or right, and whether a person has been there and changed it. */
class Given {
  readonly wrong = signal(false);
  readonly been = signal(false);
  readonly native = new FormControl('');

  set(wrong: boolean, been: boolean): void {
    this.wrong.set(wrong);
    this.been.set(been);
    this.native.setErrors(wrong ? { required: true } : null);
    if (been) {
      this.native.markAsTouched();
      this.native.markAsDirty();
    }
  }
}

@Directive()
abstract class Page {
  readonly a = new Given();
  readonly b = new Given();
  readonly submitted = signal(false);
  readonly errors = [{ kind: 'required' }];
  readonly options = [{ value: 'one', label: 'One' }];
  readonly nodes = [{ key: 'one', label: 'One' }];
  readonly text: NasConfigFieldModel = { name: 'title', label: 'Title', kind: 'text', value: null, hint: 'One line' };
  readonly choice: NasConfigFieldModel = { name: 'plan', label: 'Plan', kind: 'choice', value: null, choices: ['one'], hint: 'One line' };
  private readonly control = viewChild(NasControlState);
  private readonly input = viewChild(NasFieldInput);
  /** The control a field is handed. */
  readonly handed = signal<NasFieldControl | null>(null);
  /** The control the page itself draws. */
  drawn(): NasFieldControl | null {
    return this.control() ?? this.input() ?? null;
  }
}

/** A component of the page's own with a control in its template. */
@Component({ selector: 'app-inside', imports: PARTS, changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class Inside extends Page {}

@Component({ imports: [...PARTS, Inside], changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class Outside extends Page {
  readonly inside = viewChild(Inside);
}

const state = (id: string) =>
  `[invalid]="${id}.wrong()" [touched]="${id}.been()" [dirty]="${id}.been()" [errors]="${id}.wrong() ? errors : []"`;
const CONTROLS: Readonly<Record<string, (id: string) => string>> = {
  'the select': (id) => `<nas-select data-c="${id}" label="Plan" [options]="options" ${state(id)} />`,
  'the multi-select': (id) => `<nas-multi-select data-c="${id}" label="Plans" [options]="options" ${state(id)} />`,
  'the combobox': (id) => `<nas-combobox data-c="${id}" label="Plan" [options]="options" ${state(id)} />`,
  'the money box': (id) => `<nas-money-box data-c="${id}" ${state(id)} />`,
  'the number box': (id) => `<nas-number-box data-c="${id}" ${state(id)} />`,
  'the date range': (id) => `<nas-date-range data-c="${id}" ${state(id)} />`,
  'the calendar': (id) => `<nas-calendar data-c="${id}" ${state(id)} />`,
  'the calendar range': (id) => `<nas-calendar-range data-c="${id}" ${state(id)} />`,
  'the bullet list': (id) => `<nas-bullet-list data-c="${id}" ${state(id)} />`,
  'the tree': (id) => `<nas-tree data-c="${id}" checkable [nodes]="nodes" ${state(id)} />`,
  'the config field, a text': (id) => `<nas-config-field data-c="${id}" [field]="text" [submitted]="submitted()" ${state(id)} />`,
  'the config field, a choice': (id) => `<nas-config-field data-c="${id}" [field]="choice" [submitted]="submitted()" ${state(id)} />`,
  'a native input': (id) => `<input data-c="${id}" nasFieldInput [formControl]="${id}.native" />`,
};

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 2; i++) {
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

async function render(outside: string, inside = '') {
  TestBed.overrideTemplate(Outside, outside);
  TestBed.overrideTemplate(Inside, inside);
  const fixture = TestBed.createComponent(Outside);
  document.body.appendChild(fixture.nativeElement);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const page = fixture.componentInstance;
  /** Whether a control says it is wrong: on itself, or on the element inside it a person uses. */
  const says = (id: string) => {
    const at = el.querySelector(`[data-c="${id}"]`)!;
    return at.matches('[aria-invalid="true"]') || !!at.querySelector('[aria-invalid="true"]');
  };
  const set = async (change: () => void) => {
    change();
    await settle(fixture);
  };
  return { el, page, says, set, shown: () => !!el.querySelector('[data-part="field-error"]'), done: () => el.remove() };
}

describe('whose error a control wears', () => {
  for (const [name, draw] of Object.entries(CONTROLS)) {
    describe(name, () => {
      it('alone: its own, once a person has been there', async () => {
        const { page, says, set, done } = await render(draw('a'));
        await set(() => page.a.set(true, false));
        expect(says('a'), 'wrong, and nobody has been there').toBe(false);
        await set(() => page.a.set(true, true));
        expect(says('a')).toBe(true);
        await set(() => page.a.set(false, true));
        expect(says('a'), 'right again').toBe(false);
        done();
      });

      it('in its own field: while the field shows it', async () => {
        const { page, says, set, done } = await render(`<nas-field label="Plan" [submitted]="submitted()">${draw('a')}</nas-field>`);
        await set(() => page.a.set(true, false));
        expect(says('a')).toBe(false);
        await set(() => page.submitted.set(true));
        expect(says('a'), 'submitted').toBe(true);
        await set(() => page.a.set(false, false));
        expect(says('a'), 'submitted, and right').toBe(false);
        done();
      });

      it("the second control in one field: its own, never the first's", async () => {
        const { page, says, set, done } = await render(
          `<nas-field label="Plan" [submitted]="submitted()"><nas-money-box data-c="b" ${state('b')} />${draw('a')}</nas-field>`,
        );
        await set(() => page.a.set(true, true));
        expect([says('b'), says('a')], 'the second is wrong').toEqual([false, true]);
        await set(() => {
          page.a.set(false, true);
          page.b.set(true, false);
          page.submitted.set(true);
        });
        expect([says('b'), says('a')], 'the first is wrong, and submitted').toEqual([true, false]);
        done();
      });

      it('in a component of its own inside a field that reads nothing: its own', async () => {
        const { page, says, set, done } = await render(`<nas-field label="Plan" [submitted]="true"><app-inside /></nas-field>`, draw('a'));
        const inside = page.inside()!;
        await set(() => inside.a.set(true, true));
        expect(says('a')).toBe(true);
        await set(() => inside.a.set(false, true));
        expect(says('a')).toBe(false);
        done();
      });

      it("in a bullet list's slot, the list in a field: its own, never the list's", async () => {
        const { el, page, says, set, done } = await render(
          `<nas-field label="Steps" [submitted]="submitted()"><nas-bullet-list ${state('b')}><ng-template nasBulletSlot>${draw('a')}</ng-template></nas-bullet-list></nas-field>`,
        );
        const box = el.querySelector<HTMLTextAreaElement>('[data-part="bullet-text"]')!;
        const listSays = () => box.getAttribute('aria-invalid') === 'true';
        await set(() => box.focus());
        await set(() => {
          page.b.set(true, false);
          page.submitted.set(true);
        });
        expect([listSays(), says('a')], 'the list is wrong').toEqual([true, false]);
        await set(() => {
          page.b.set(false, true);
          page.a.set(true, true);
        });
        expect([listSays(), says('a')], 'the control in the slot is wrong').toEqual([false, true]);
        done();
      });

      it('given to a field by `fieldControl`, beside it or inside another component in it: while the field shows it', async () => {
        const beside = await render(`${draw('a')}<nas-field label="Plan" [submitted]="submitted()" [fieldControl]="handed()" />`);
        await beside.set(() => {
          beside.page.handed.set(beside.page.drawn());
          beside.page.a.set(true, false);
        });
        expect([beside.shown(), beside.says('a')]).toEqual([false, false]);
        await beside.set(() => beside.page.submitted.set(true));
        expect([beside.shown(), beside.says('a')], 'submitted').toEqual([true, true]);
        beside.done();

        TestBed.resetTestingModule();
        const within = await render(
          `<nas-field label="Plan" [submitted]="submitted()" [fieldControl]="handed()"><app-inside /></nas-field>`,
          draw('a'),
        );
        const inside = within.page.inside()!;
        await within.set(() => {
          within.page.handed.set(inside.drawn());
          inside.a.set(true, false);
        });
        expect([within.shown(), within.says('a')]).toEqual([false, false]);
        await within.set(() => within.page.submitted.set(true));
        expect([within.shown(), within.says('a')], 'submitted').toEqual([true, true]);
        await within.set(() => within.page.handed.set(null));
        expect([within.shown(), within.says('a')], 'the field reads it no longer, and nobody has been there').toEqual([false, false]);
        within.done();
      });
    });
  }
});

describe('a field on the page a server sends', () => {
  for (const [name, draw] of Object.entries({
    ...CONTROLS,
    'radio buttons': (id: string) =>
      `<div data-c="${id}">@for (option of options; track option.value) {<label><input nasFieldInput type="radio" name="plan" [value]="option.value" /> {{ option.label }}</label>}</div>`,
  })) {
    it(`${name}: the label and the hint are tied to it as it is drawn, with nothing run after`, () => {
      const own = name.startsWith('the config field');
      TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
      TestBed.overrideTemplate(Outside, own ? draw('a') : `<nas-field label="Plan" hint="One line">${draw('a')}</nas-field>`);
      const fixture = TestBed.createComponent(Outside);
      // The page as it is drawn, before the browser's own turn after a render.
      fixture.changeDetectorRef.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      const label = el.querySelector<HTMLLabelElement>('[data-part="field-label"]')!;
      const hint = el.querySelector('[data-part="field-hint"]')!;
      const control = el.querySelector('[data-c="a"]')!;
      const named = label.htmlFor ? el.querySelector(`[id="${label.htmlFor}"]`) : el.querySelector(`[aria-labelledby~="${label.id}"]`);
      expect(named && (control.contains(named) || named.contains(control)), 'the label names the control').toBe(true);
      expect(el.querySelector(`[aria-describedby~="${hint.id}"]`), 'and the hint describes it').not.toBeNull();
    });
  }
});

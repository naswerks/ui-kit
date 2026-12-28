---
title: 'Forms'
description: 'Use the form controls with Angular forms, and show labels, hints and errors.'
order: 1
keywords:
  - 'forms'
  - 'fields'
  - 'inputs'
  - 'signal forms'
  - 'reactive forms'
  - 'ngModel'
  - 'validation'
  - 'error message'
  - 'checkbox'
  - 'radio'
  - 'prefix'
  - 'label'
  - 'submit'
  - 'autosave'
---

Every form control works with signal forms, reactive forms, `ngModel` and plain two-way binding:

<!-- code
import { signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import type { FieldTree } from '@angular/forms/signals';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
readonly plans: NasOption<string>[] = [];
form!: FieldTree<{ plan: string | null }>;
plan!: any;
-->

```html
<nas-select [formField]="form.plan" [options]="plans" />
<nas-select [formControl]="plan" [options]="plans" />
<nas-select [(ngModel)]="plan" [options]="plans" />
<nas-select [(value)]="plan" [options]="plans" />
```

The form handles the rest, including the disabled, read-only, required and error states. You can also set them yourself, as in
`<nas-select required>`.

## Fields

Wrap a control in [`nas-field`](../../components/forms/field.md) to give it a label, a hint and an error message. The field reads
everything else from the control, so you don't have to connect them yourself.

The kit's own controls work inside a field right away. For a native `input`, `textarea` or `select`, add `nasFieldInput`:

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, maxLength, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

@Component({
  selector: 'app-profile-fields',
  imports: [FormField, NasField, NasFieldInput, NasSelect],
  template: `
    <nas-field label="Name" hint="As it prints on the invoice">
      <input nasFieldInput type="text" class="input w-full" [formField]="profile.name" />
    </nas-field>
    <nas-field label="Country">
      <nas-select [options]="countries" [formField]="profile.country" />
    </nas-field>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileFields {
  protected readonly model = signal({ name: '', country: '' });
  protected readonly profile = form(this.model, (path) => {
    required(path.name);
    maxLength(path.name, 80);
    required(path.country);
  });
  protected readonly countries = [
    { value: 'ie', label: 'Ireland' },
    { value: 'pt', label: 'Portugal' },
  ];
}
```

If you want native inputs to look the same as the kit's controls, add
[`refinements.css`](../customize/customize.md#stylesheets) to your styles.

## Errors

A field shows its error after the user changes it and moves on, or after the form is submitted. Set `submitted` on the field when that
happens, also with a reactive form.

The message comes from the error's own `message`. If it doesn't have one, the kit uses a default for that type of error, such as
"Required". You can change the defaults with `provideUiKit({ words: { field: { error } } })`.

## Focus the first error

When a submit fails, it helps to move the user to the first field that needs fixing. Signal forms can do this with `errorSummary()` and
`focusBoundControl()`:

```ts
import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { FormField, FormRoot, email, form, required } from '@angular/forms/signals';
import { NasDateRange, type NasDateRangeValue } from '@naswerks/ui-kit/forms/date-range';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

@Component({
  selector: 'app-booking-form',
  imports: [FormField, FormRoot, NasDateRange, NasField, NasFieldInput],
  template: `
    <form class="flex max-w-md flex-col gap-2" [formRoot]="booking" (submit)="submitted.set(true)">
      <nas-field label="Email" [submitted]="submitted()">
        <input nasFieldInput type="email" class="input w-full" [formField]="booking.email" />
      </nas-field>
      <nas-field label="Stay" [submitted]="submitted()">
        <nas-date-range [formField]="booking.stay" />
      </nas-field>
      <button type="submit" class="btn btn-primary self-start" [disabled]="booking().submitting()">Book</button>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingForm {
  readonly booked = output<string>();
  protected readonly submitted = signal(false);
  protected readonly model = signal<{ email: string; stay: NasDateRangeValue }>({ email: '', stay: { from: null, to: null } });
  protected readonly booking = form(
    this.model,
    (path) => {
      required(path.email);
      email(path.email);
    },
    {
      submission: {
        action: async (field) => this.booked.emit(field().value().email),
        onInvalid: (field) => field().errorSummary()[0]?.fieldTree().focusBoundControl(),
      },
    },
  );
}
```

With a reactive form, call `focus()` on the first invalid control.

## Checkboxes and toggles

Checkboxes and toggles are native inputs with daisyUI's `checkbox` and `toggle` classes, as
[Checkbox, radio and switch](../../components/forms/checkbox.md) shows. To put text next to the box, wrap both in a `<label>`:

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

@Component({
  selector: 'app-consent-fields',
  imports: [FormField, NasField, NasFieldInput],
  template: `
    <nas-field label="Archive old invoices" hint="After two years">
      <input nasFieldInput type="checkbox" class="toggle toggle-primary" [formField]="settings.archive" />
    </nas-field>
    <nas-field label="Terms">
      <label class="flex items-center gap-2">
        <input nasFieldInput type="checkbox" class="checkbox checkbox-primary" [formField]="settings.terms" />
        I accept the terms
      </label>
    </nas-field>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsentFields {
  protected readonly model = signal({ archive: true, terms: false });
  protected readonly settings = form(this.model, (path) => {
    required(path.terms, { message: 'Accept the terms to go on' });
  });
}
```

For a group of checkboxes, give each one its own field and put them in a `<fieldset>` with a `<legend>`.

## Radio buttons

Put all the radio buttons for one question in the same field. Each one needs `nasFieldInput` and the same form field:

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

@Component({
  selector: 'app-plan-field',
  imports: [FormField, NasField, NasFieldInput],
  template: `
    <nas-field label="Plan" hint="Change it at any time" [submitted]="submitted()">
      @for (plan of plans; track plan.id) {
        <label class="flex items-center gap-2 py-1">
          <input nasFieldInput type="radio" class="radio radio-primary" [value]="plan.id" [formField]="order.plan" />
          {{ plan.name }}
        </label>
      }
    </nas-field>
    <button type="button" class="btn btn-primary" (click)="submitted.set(true)">Continue</button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanField {
  protected readonly plans = [
    { id: 'monthly', name: 'Monthly' },
    { id: 'yearly', name: 'Yearly' },
  ];
  protected readonly submitted = signal(false);
  protected readonly model = signal({ plan: '' });
  protected readonly order = form(this.model, (path) => {
    required(path.plan, { message: 'Choose a plan' });
  });
}
```

## Prefixes and suffixes

To show a unit or an icon inside an input, put daisyUI's `input` class on a `<label>` around it instead of on the input:

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, min, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

@Component({
  selector: 'app-parcel-fields',
  imports: [FormField, NasField, NasFieldInput],
  template: `
    <nas-field label="Shop address">
      <label class="input w-full">
        <span class="text-base-content/70">https://</span>
        <input nasFieldInput type="text" [formField]="parcel.shop" />
      </label>
    </nas-field>
    <nas-field label="Weight">
      <label class="input w-full">
        <input nasFieldInput type="number" [formField]="parcel.weight" />
        <span class="text-base-content/70">kg</span>
      </label>
    </nas-field>
    <nas-field label="Password">
      <div class="input w-full">
        <input nasFieldInput [type]="shown() ? 'text' : 'password'" [formField]="parcel.password" />
        <button type="button" class="btn btn-ghost btn-xs" [attr.aria-pressed]="shown()" (click)="shown.set(!shown())">Show</button>
      </div>
    </nas-field>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParcelFields {
  protected readonly shown = signal(false);
  protected readonly model = signal<{ shop: string; weight: number | null; password: string }>({ shop: '', weight: null, password: '' });
  protected readonly parcel = form(this.model, (path) => {
    required(path.shop);
    required(path.weight);
    min(path.weight, 1);
    required(path.password);
  });
}
```

If you're adding a button, use a `<div>` instead of a `<label>`, so clicking the button doesn't also focus the input. For amounts of money,
use the [money input](../../components/forms/money-input.md).

## Read-only and preview

Set `state` on a field to switch between editing and viewing:

- `editable` shows the control. This is the default.
- `read-only` shows the value as text in place of the control.
- `preview` shows the value as text, without a box or a required mark.
- `loading` shows a placeholder while the value loads.

Use one signal for all of them to switch a whole form between view and edit.

## Autosave

Each control tells you what the user is doing, which makes it easy to save as they go:

| Output or signal | When it happens                                                                       |
| ---------------- | ------------------------------------------------------------------------------------- |
| `typing`         | The user is typing.                                                                   |
| `committed`      | The change is final: an option was picked, or the user left a text input. Save here.  |
| `entered`        | The control got focus.                                                                |
| `left`           | The control lost focus.                                                               |
| `opened`         | The control's list opened.                                                            |
| `closed`         | The control's list closed.                                                            |
| `active`         | A signal that is true while the user is in the control. Use it to hold off a refresh. |

These only respond to the user. Setting a value from your code doesn't trigger them.

## Incomplete values

If a user types half a date, or a decimal where you need a whole number, the control keeps its last valid value. The form gets a `parse` or
`integer` error until the value is complete.

## Labels around a select

Don't wrap a select, or any other control with a dropdown, in a `<label>`. Clicking an option would also click the label and open the list
again. Use `nas-field`, or set the control's own `label`.

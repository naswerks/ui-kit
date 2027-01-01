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

```example
guide-forms-fields
```

If you want native inputs to look the same as the kit's controls, add
[`refinements.css`](../customize/customize.md#stylesheets) to your styles.

## Errors

A field shows its error after the user changes it and moves on, or after the form is submitted. Set `submitted` on the field when that
happens, also with a reactive form.

The message comes from the error's own `message`. If it doesn't have one, the kit uses a default for that type of error, such as
"Required". You can change the defaults with `provideUiKit({ words: { field: { error } } })`.

If a control has several errors, the field shows the first. Set [`allErrors`](../../components/forms/field.md#several-errors) on the field
to show them all.

## Focus the first error

When a submit fails, it helps to move the user to the first field that needs fixing. Signal forms can do this with `errorSummary()` and
`focusBoundControl()`:

```example
guide-forms-first-error
```

With a reactive form, call `focus()` on the first invalid control.

## Checkboxes and toggles

Checkboxes and toggles are native inputs with daisyUI's `checkbox` and `toggle` classes, as
[Checkbox, radio and switch](../../components/forms/checkbox.md) shows. To put text next to the box, wrap both in a `<label>`:

```example
guide-forms-checkboxes
```

For a group of checkboxes, give each one its own field and put them in a `<fieldset>` with a `<legend>`.

## Radio buttons

Put all the radio buttons for one question in the same field. Each one needs `nasFieldInput` and the same form field:

```example
guide-forms-radios
```

## Prefixes and suffixes

To show a unit or an icon inside an input, put daisyUI's `input` class on a `<label>` around it instead of on the input:

```example
guide-forms-affixes
```

If you're adding a button, use a `<div>` instead of a `<label>`, so clicking the button doesn't also focus the input. For a number, use
the [number input](../../components/forms/number-input.md), and for amounts of money the
[money input](../../components/forms/money-input.md).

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

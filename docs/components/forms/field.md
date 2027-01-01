---
title: 'Field'
description: 'Adds a label, hint and error message to a form control.'
order: 4
keywords:
  - 'field'
  - 'form field'
  - 'label'
  - 'validation'
  - 'error message'
  - 'required'
api:
  - 'NasField'
  - 'NasFieldInput'
  - 'NasFieldState'
  - 'NasFieldSize'
  - 'NasFieldOrientation'
slots:
  - name: '*'
    desc: 'One form control.'
  - name: '[field-badges]'
    desc: 'A badge or small button next to the label.'
  - name: '[field-leading]'
    desc: 'An icon before the control.'
parts:
  - name: 'field'
    desc: 'The field.'
  - name: 'field-label'
    desc: 'The label.'
  - name: 'field-required'
    desc: 'The required mark.'
  - name: 'field-control'
    desc: 'The control, with its icon and clear button.'
  - name: 'field-leading'
    desc: 'The icon before the control.'
  - name: 'field-clear'
    desc: 'The clear button.'
  - name: 'field-hint'
    desc: 'The hint.'
  - name: 'field-reasons'
    desc: 'Why the control is disabled.'
  - name: 'field-error'
    desc: 'The error message.'
  - name: 'field-loading'
    desc: 'The loading placeholder.'
  - name: 'field-text'
    desc: 'The value as text, in preview or read-only.'
testIds:
  - name: '{id}-clear'
    desc: 'The clear button.'
  - name: '{id}-error'
    desc: 'The error message.'
kind: 'part'
since: '0.2.0'
changed: '0.11.0'
card:
  example: 'field-order'
  scale: 0.5
---

> [!NOTE]
> The kit's own controls work inside a field right away. For a native `input`, `textarea` or `select`, add `nasFieldInput`. For your own
> control, provide [`NAS_FIELD_CONTROL`](custom-controls.md#fields). If the control is inside another component, do the same there, or pass it
> to the field as `fieldControl`.

## States

Click through the states, then press Submit with the field empty. In `preview` and `read-only` the field shows the value as text. A value
with several lines, such as a text area's, keeps its line breaks.

```example
field-states
```

## In a form

Press Order without filling anything in. Focus moves to the first field with an error.

```example
field-order
```

[Forms](../../guide/usage/forms.md) has the code for radio buttons, checkboxes and suffixes, and explains when errors show.

## Several errors

A field shows the first error of its control. Set `allErrors` to show each of them on its own line, for example for the rules of a password.

<!-- code
import { signal } from '@angular/core';
import { form, minLength, pattern } from '@angular/forms/signals';
  readonly signUp = form(signal({ password: '' }), (path) => {
    minLength(path.password, 8);
    pattern(path.password, /\d/);
  });
-->

```html
<nas-field label="Password" allErrors>
  <input nasFieldInput type="password" class="input w-full" [formField]="signUp.password" />
</nas-field>
```

## Label beside the control

Set `orientation` to `horizontal` to put the label beside the control. The labels of a form line up: each takes the width of
`--nas-field-label-width`, which is `10rem` unless you set it. On a phone the label goes back above the control.

```example
field-beside
```

## Style a state

The field tells your stylesheet what state it's in. Its `data-part="field"` element has `data-required` when the control is required,
`data-empty` when it has no value and `data-invalid` while the error shows. It also has `data-state` and `data-orientation`, with the values
you set.

This rule tints a required field that is still empty:

```css
[data-part='field'][data-required][data-empty] :is(.input, .select, .textarea) {
  background-color: color-mix(in oklab, var(--color-warning) 15%, var(--color-base-100));
}
```

[Your design system](../../guide/customize/design-system.md#where-your-styles-go) says where to put a rule like this.

## Keyboard

Clicking the label moves focus to the control. The clear button empties it and keeps focus there.

## Accessibility

The label, hint and error are connected to the control for you, also with server rendering. For a control with several inputs, such as a date
range or radio buttons, the label names the whole group.

To put several checkboxes in one field, make them [a control of your own](custom-controls.md#fields): give the element around them
`role="group"` and return it from `labelTarget()`. The label then names the group, and the hint and the error describe it.

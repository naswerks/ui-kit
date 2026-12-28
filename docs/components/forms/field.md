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
card:
  example: 'field-order'
  scale: 0.5
---

> [!NOTE]
> The kit's own controls work inside a field right away. For a native `input`, `textarea` or `select`, add `nasFieldInput`. For your own
> control, provide [`NAS_FIELD_CONTROL`](custom-controls.md#fields). If the control is inside another component, do the same there, or pass it
> to the field as `fieldControl`.

## States

Click through the states, then press Submit with the field empty.

```example
field-states
```

## In a form

Press Order without filling anything in. Focus moves to the first field with an error.

```example
field-order
```

[Forms](../../guide/usage/forms.md) has the code for radio buttons, checkboxes and suffixes, and explains when errors show.

## Keyboard

Clicking the label moves focus to the control. The clear button empties it and keeps focus there.

## Accessibility

The label, hint and error are connected to the control for you, also with server rendering. For a control with several inputs, such as a date
range or radio buttons, the label names the whole group.

---
title: 'Checkbox, radio and switch'
description: "daisyUI's checkbox, radio and toggle classes on native inputs, and a segmented control."
order: 3
keywords:
  - 'checkbox'
  - 'tick box'
  - 'indeterminate'
  - 'partly ticked'
  - 'select all'
  - 'radio'
  - 'radio button'
  - 'radio group'
  - 'one choice'
  - 'toggle'
  - 'switch'
  - 'on off'
  - 'setting'
  - 'segmented control'
classnames:
  component:
    - class: 'checkbox'
      desc: 'A checkbox.'
    - class: 'radio'
      desc: 'A radio button.'
    - class: 'toggle'
      desc: 'A switch.'
    - class: 'join'
      desc: 'Joins the radio buttons of a segmented control.'
  part:
    - class: 'join-item'
      desc: 'A radio button in a segmented control.'
  color:
    - class: 'checkbox-primary'
      desc: 'The primary color when checked.'
    - class: 'radio-primary'
      desc: 'The primary color when selected.'
    - class: 'toggle-primary'
      desc: 'The primary color when on.'
  size:
    - class: 'checkbox-sm'
      desc: 'A smaller size, for lists and tables.'
    - class: 'toggle-sm'
      desc: 'A smaller size.'
kind: 'class'
since: '0.1.0'
card:
  example: 'class-checkbox-states'
---

## Checkbox

A native checkbox with daisyUI's `checkbox` class.

The third one is partly checked. You can only set that from code, with `indeterminate`.

```example
class-checkbox-states
```

Put the text in a `<label>` around the checkbox, so users can click it too. In a form, add `nasFieldInput` and put it in a
[field](field.md). To select rows in a table, use [row select](../data/table-rows.md#row-select).

[daisyUI's checkbox](https://daisyui.com/components/checkbox/) lists every color and size. With `refinements.css`, checkboxes get the same focus
ring as buttons. With `touch.css`, they're bigger on touch screens.

## Radio

A native radio button with daisyUI's `radio` class.

```example
class-radio-set
```

Give all the buttons in a group the same `name`, and put them in a `<fieldset>` with a `<legend>`. In a form, use one field for the whole group,
as shown in [Forms](../../guide/usage/forms.md#radio-buttons).

[daisyUI's radio](https://daisyui.com/components/radio/) lists every color and size. With `refinements.css`, radio buttons get the same focus
ring as buttons. With `touch.css`, they're bigger on touch screens.

## Switch

A native checkbox with daisyUI's `toggle` class and `role="switch"`.

```example
class-toggle-settings
```

Use a switch for a setting that changes right away, and a [checkbox](#checkbox) for a choice that is saved with a form. With `role="switch"`,
screen readers say "on" and "off".

[daisyUI's toggle](https://daisyui.com/components/toggle/) lists every color and size. With `refinements.css`, toggles get the same focus ring
as buttons. With `touch.css`, they're bigger on touch screens.

## Segmented control

A set of radio buttons that look like one control.

```example
class-radio-segmented
```

The arrow keys work without any extra code. The `forced-color-adjust-none` class keeps the color of the selected one in Windows high contrast
mode.

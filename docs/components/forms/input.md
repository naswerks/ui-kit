---
title: 'Input'
description: "daisyUI's input, textarea and select classes, with a number input, a password input, a one-time code and a slider."
order: 1
keywords:
  - 'input'
  - 'text input'
  - 'textarea'
  - 'select'
  - 'field'
  - 'fieldset'
  - 'number input'
  - 'stepper'
  - 'password'
  - 'otp'
  - 'one-time code'
  - 'slider'
  - 'range'
classnames:
  component:
    - class: 'input'
      desc: 'A text input.'
    - class: 'textarea'
      desc: 'A textarea.'
    - class: 'select'
      desc: 'A native select.'
    - class: 'range'
      desc: 'A slider.'
    - class: 'otp'
      desc: 'A one-time code input.'
  part:
    - class: 'fieldset-legend'
      desc: 'The title of a fieldset.'
    - class: 'fieldset-label'
      desc: 'A label in a fieldset.'
  style:
    - class: 'input-ghost'
      desc: "daisyUI's own style, without changes."
  color:
    - class: 'input-error'
      desc: 'The error color.'
kind: 'class'
since: '0.1.0'
card:
  example: 'class-input-password'
---

## Input

A native `<input>`, `<textarea>` or `<select>` with daisyUI's `input`, `textarea` or `select` class.

The second one is invalid.

```example
class-input-family
```

Set `aria-invalid="true"` to show the error style. To put an icon or a unit inside the input, see
[Forms](../../guide/usage/forms.md#prefixes-and-suffixes). For a date or a time, see [Date and time](date-and-time.md).

[daisyUI's input](https://daisyui.com/components/input/) lists every style, color and size. With `refinements.css`, native inputs look the same
as the kit's own form controls. With `touch.css`, phones don't zoom in when an input gets focus.

## Number input

A number input with minus and plus buttons.

```example
class-input-number
```

The limits are the form's `min` and `max` rules, 1 and 12 here. The buttons are left out of the tab order because the arrow keys already
change the value, and a click on one leaves the focus where it is. The browser's own arrows are hidden with `hidden`, so the number
stays in the middle. For prices, use the [money input](money-input.md).

## Password

A password input with a button to show what was typed.

```example
class-input-password
```

Set `autocomplete` to `current-password` on a sign-in page and `new-password` on a sign-up page, so password managers work.

## One-time code

One input that looks like six, for a code sent to the user's phone.

```example
class-input-code
```

This uses daisyUI's [`otp`](https://daisyui.com/components/otp/) class, which needs daisyUI 5.6 or newer. It's a single input, so pasting a
code and filling it from a text message both work. The `forced-colors` class gives it a focus outline in Windows high contrast mode.

## Slider

A native range input with daisyUI's `range` class.

```example
class-input-slider
```

The arrow keys change the value by one `step`. [daisyUI's range](https://daisyui.com/components/range/) lists every color and size.

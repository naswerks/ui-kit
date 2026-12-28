---
title: 'Button'
description: "daisyUI's button class, with button groups, toggle buttons, loading buttons and links."
order: 1
keywords:
  - 'button'
  - 'btn'
  - 'outline'
  - 'button group'
  - 'join'
  - 'toggle button'
  - 'aria-pressed'
  - 'loading button'
  - 'spinner'
  - 'link'
  - 'anchor'
  - 'text color'
classnames:
  component:
    - class: 'btn'
      desc: 'A button.'
    - class: 'join'
      desc: 'Joins buttons into a group.'
    - class: 'link'
      desc: 'A link.'
  part:
    - class: 'join-item'
      desc: 'A button in a group.'
  style:
    - class: 'btn-outline'
      desc: 'Gets a light tint on hover instead of filling in.'
    - class: 'btn-link'
      desc: 'Text that is easier to read.'
  color:
    - class: 'btn-primary'
      desc: 'With btn-outline, text that is easier to read.'
    - class: 'btn-error'
      desc: 'With btn-outline, text that is easier to read.'
    - class: 'link-primary'
      desc: 'A primary color that is easier to read as text.'
    - class: 'link-error'
      desc: 'An error color that is easier to read as text.'
kind: 'class'
since: '0.1.0'
card:
  example: 'class-button-roles'
  scale: 0.85
---

## Button

A native `<button>` with daisyUI's `btn` class.

```example
class-button-roles
```

[daisyUI's button](https://daisyui.com/components/button/) lists every style, color and size. With `refinements.css`, all buttons get the same
focus ring, and outline buttons get a light tint on hover instead of filling in.

## Button groups

Buttons joined into one control, where one of them is selected.

```example
class-button-group
```

Use `btn-primary` or `btn-active` to show which button in a group is selected, and `aria-pressed` to tell screen readers. The `join` and
`join-item` classes come from [daisyUI's join](https://daisyui.com/components/join/).

## Toggle button

A button that is on or off.

```example
class-button-toggle
```

`aria-pressed` tells screen readers which one it is, so keep the button's text the same in both states. The `forced-color-adjust-none` class
keeps the color of the on state in Windows high contrast mode.

## Loading button

A button that shows a spinner and ignores clicks while it works.

```example
class-button-loading
```

It uses `aria-disabled` instead of `disabled`, so it keeps focus. The spinner is
[daisyUI's loading](https://daisyui.com/components/loading/). On a form's submit button, `disabled` while the form is submitting is
enough, as in [Forms](../../guide/usage/forms.md#focus-the-first-error).

## Link

A native link with daisyUI's `link` class.

```example
class-link-roles
```

[daisyUI's link](https://daisyui.com/components/link/) lists every color. With `refinements.css`, colored links are easier to read.

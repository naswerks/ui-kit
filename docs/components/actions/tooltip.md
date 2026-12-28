---
title: 'Tooltip'
description: 'Shows a short explanation when the user hovers, focuses or taps an element.'
order: 3
keywords:
  - 'tooltip'
  - 'hint'
  - 'title'
  - 'hover'
  - 'focus'
  - 'long press'
  - 'info'
  - 'help'
  - 'explain'
  - 'tooltip button'
api:
  - 'NasTooltip'
  - 'placeTooltip'
  - 'NasTooltipButton'
parts:
  - name: 'tooltip'
    desc: 'The tooltip.'
  - name: 'tooltip-button'
    desc: 'The button.'
testIds:
  - name: '{id}'
    desc: 'Tooltip button: the button.'
kind: 'part'
since: '0.1.0'
changed: '0.2.0'
card:
  example: 'tooltip-badge'
---

## Tooltip

Shows a short explanation when the user hovers, focuses or taps an element.

Tooltips open after half a second on hover, and right away with the keyboard or a tap. You can change the delay, or use the browser's own
tooltips instead, with [`provideUiKit`](../../guide/customize/customize.md#behavior). On a button or link, touch users press and hold to see it.

Don't put important information only in a tooltip. For that, use a [tooltip button](#tooltip-button). To explain why a button is
disabled, see this [recipe](../../guide/usage/recipes.md#explain-a-disabled-button).

```example
tooltip-badge
```

To show a tooltip only when the text is cut off, set `nasTooltipWhen="cut"`. A tooltip that repeats the text of its element already works that way.

## Tooltip button

A small help button that shows extra information when clicked.

Use it instead of a [tooltip](#tooltip) when the information isn't shown anywhere else, because users can always reach it with the
keyboard.

```example
tooltip-button-rest
```

## Keyboard

**Tooltip.** The tooltip opens when you move focus to the element, if it can get focus. Escape closes it.

**Tooltip button.** Enter or Space opens it. Escape closes it, and so does moving focus away.

## Accessibility

**Tooltip.** Screen readers read the tooltip as a description of the element, also while it's closed.

**Tooltip button.** Screen readers can read the information without opening it.

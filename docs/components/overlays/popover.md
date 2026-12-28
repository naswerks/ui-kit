---
title: 'Popover'
description: 'A panel that opens from a button and can hold any content.'
order: 3
keywords:
  - 'popover'
  - 'card'
  - 'flyout'
  - 'overlay'
api:
  - 'NasPopover'
parts:
  - name: 'popover-panel'
    desc: 'The panel.'
kind: 'part'
since: '0.1.0'
changed: '0.6.0'
card:
  example: 'popover-card'
---

> [!NOTE]
> Use `nasPopoverWidth` to set the width, and `nasPopoverPanelClass` to add your own classes.

## Example

```example
popover-card
```

## Keyboard

Enter or Space opens the panel, and Tab moves into it. Escape closes it and returns focus to the button.

## Accessibility

The panel is a `dialog` named by its button.

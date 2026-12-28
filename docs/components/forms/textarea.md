---
title: 'Textarea'
description: 'Makes a textarea grow as the user types.'
order: 8
keywords:
  - 'textarea'
  - 'autosize'
  - 'auto grow'
  - 'field-sizing'
api:
  - 'NasGrow'
kind: 'part'
since: '0.4.0'
card:
  example: 'grow-notes'
---

> [!NOTE]
> `nasGrow="5"` grows up to five rows and then scrolls. The default is eight. Set `rows` for the starting height.

## Example

```example
grow-notes
```

A textarea that keeps its height needs only daisyUI's `textarea` class, as [Input](input.md#input) shows.

## With a minimum height

This one starts at six rows and grows to twelve.

```example
grow-answer
```

## Accessibility

It's still a normal `<textarea>`, so add a label as usual.

---
title: 'Config field'
description: 'Shows the right control for a setting: text, number, toggle or choice.'
order: 12
keywords:
  - 'settings'
  - 'configuration'
  - 'form field'
  - 'toggle'
  - 'number'
api:
  - 'NasConfigField'
  - 'NasConfigFieldModel'
  - 'NasConfigChoice'
  - 'NasConfigValue'
slots:
  - name: '[field-badges]'
    desc: 'A badge or small button next to the label.'
parts:
  - name: 'unit'
    desc: 'The unit after the label.'
testIds:
  - name: '{id}'
    desc: 'The control.'
kind: 'part'
status: 'experimental'
since: '0.1.0'
card:
  example: 'config-field-kinds'
  scale: 0.5
---

> [!NOTE]
> Use it when your settings come from data and you don't know in advance which control each one needs. Set `kind` to choose the control.

## All kinds

```example
config-field-kinds
```

Number fields show an error for anything that isn't a number, and `integer` fields for decimals. The value stays the same until the text is
valid. `min` and `max` don't show an error, so check them in your form.

## Keyboard

Each kind uses the keyboard shortcuts of its control. The arrow keys change a number, and Space changes a toggle.

## Accessibility

Each control is named by its label, and errors are connected to it.

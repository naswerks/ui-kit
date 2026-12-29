---
title: 'Detail list'
description: 'Shows the details of one record as a list of labels and values.'
order: 8
keywords:
  - 'description list'
  - 'key value'
  - 'record'
  - 'details'
api:
  - 'NasDetailList'
  - 'NasDetailItem'
slots:
  - name: '*'
    desc: 'Your own rows, after the ones in `items`.'
parts:
  - name: 'detail-list'
    desc: 'The list.'
  - name: 'detail-label'
    desc: 'A label.'
  - name: 'detail-value'
    desc: 'A value.'
testIds:
  - name: '{id}'
    desc: 'The list.'
kind: 'part'
since: '0.1.0'
card:
  example: 'detail-list-profile'
---

> [!NOTE]
> To add a row with a link or a badge, put `<div class="col-span-2 grid grid-cols-subgrid">` inside the list, with a label and a value in it.
> If the list is narrower than 24rem, each value moves under its label.

## Example

Empty values show a dash. Zero is shown as 0.

```example
detail-list-profile
```

## Accessibility

It's a `<dl>`, with a `<dt>` for each label and a `<dd>` for each value.

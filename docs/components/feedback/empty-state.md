---
title: 'Empty state'
description: 'A message for a page or list that has no data yet.'
order: 6
keywords:
  - 'empty'
  - 'no data'
  - 'placeholder'
  - 'blank slate'
api:
  - 'NasEmptyState'
slots:
  - name: '*'
    desc: 'A button or link, such as one that adds the first item.'
  - name: '[empty-icon]'
    desc: 'An icon above the heading.'
testIds:
  - name: '{id}'
    desc: 'The action.'
  - name: '{id}-title'
    desc: 'The title.'
kind: 'part'
since: '0.1.0'
card:
  example: 'empty-state-full'
  scale: 0.62
---

## Heading only

```example
empty-state-title-only
```

## With an icon and a button

```example
empty-state-full
```

## Keyboard

Tab moves to the button, if there is one.

## Accessibility

The heading is an `<h3>`. Set `level` to change it.

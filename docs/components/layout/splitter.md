---
title: 'Splitter'
description: 'Two panels with a divider that users can drag to resize.'
order: 3
keywords:
  - 'splitter'
  - 'split view'
  - 'resizable panes'
  - 'separator'
  - 'divider'
api:
  - 'NasSplitter'
slots:
  - name: '[split-start]'
    desc: 'The first panel, on the left or on top.'
  - name: '[split-end]'
    desc: 'The second panel, on the right or below.'
parts:
  - name: 'split-start'
    desc: 'The first panel.'
  - name: 'splitter'
    desc: 'The divider.'
  - name: 'split-end'
    desc: 'The second panel.'
testIds:
  - name: '{id}'
    desc: 'The divider.'
kind: 'part'
since: '0.4.0'
card:
  example: 'splitter-panes'
  scale: 0.7
---

> [!NOTE]
> Give the splitter a height. Inside a page layout, it fills the space that's left. Set a `storageKey` to remember the size the user chose.

## List and details

Drag the divider, then reload the page. It stays where you left it.

```example
splitter-panes
```

## Keyboard

| Key          | What it does                 |
| ------------ | ---------------------------- |
| Arrow keys   | Move the divider by `step`.  |
| Home and End | Move it as far as it can go. |

## Accessibility

The divider is a `separator` that tells screen readers its position as a percentage.

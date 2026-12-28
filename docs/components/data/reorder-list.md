---
title: 'Reorder list'
description: 'A list that users can put in order by dragging.'
order: 13
keywords:
  - 'reorder'
  - 'sortable'
  - 'drag and drop'
  - 'order'
  - 'move tabs'
api:
  - 'NasReorderList'
  - 'NasReorderItem'
  - 'NasReorderItemContext'
  - 'NasReordered'
  - 'NasReorderTabs'
  - 'NasTabMoved'
parts:
  - name: 'reorder-list'
    desc: 'The list.'
  - name: 'reorder-item'
    desc: 'An item.'
  - name: 'reorder-handle'
    desc: 'The drag handle of an item.'
  - name: 'reorder-content'
    desc: 'The content of an item.'
  - name: 'reorder-said'
    desc: 'Where screen readers hear that an item moved.'
  - name: 'reorder-tabs-said'
    desc: 'Where screen readers hear that a tab moved.'
testIds:
  - name: '{id}'
    desc: 'The list.'
  - name: '{id}-handle-{key}'
    desc: 'The drag handle of an item.'
kind: 'part'
since: '0.4.0'
changed: '0.9.0'
card:
  example: 'reorder-list-columns'
  scale: 0.75
---

> [!NOTE]
> Bind your list to `items`. With the keyboard, it changes at every step, so save the new order when `moved` fires. If your items are objects, set
> `key` and `itemLabel`.

## List

```example
reorder-list-columns
```

## Tabs

Add `nasReorderTabs` to `nas-tabs` to let users reorder tabs, and change the order of your tabs when `moved` fires. On touch screens, they hold a
tab for a moment and then drag it.

```example
reorder-list-tabs
```

## Keyboard

| Key                         | What it does                    |
| --------------------------- | ------------------------------- |
| Space or Enter              | Picks up the item, or drops it. |
| Up and Down                 | Move the item.                  |
| Escape                      | Puts the item back.             |
| Alt + Shift + Left or Right | Moves a tab.                    |

## Accessibility

Screen readers hear how to move an item or a tab, and where it ends up. You can change the text with `words.reorder`.

---
title: 'Reorder list'
description: 'A list that users can put in order by dragging, by clicking or with the keyboard.'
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
  - name: 'reorder-moves'
    desc: 'The menu that a handle opens.'
  - name: 'tab-moves'
    desc: 'The menu that a tab opens.'
  - name: 'reorder-said'
    desc: 'Where screen readers hear that an item moved.'
  - name: 'reorder-tabs-said'
    desc: 'Where screen readers hear that a tab moved.'
testIds:
  - name: '{id}'
    desc: 'The list.'
  - name: '{id}-handle-{key}'
    desc: 'The drag handle of an item.'
  - name: '{id}-moves'
    desc: 'The menu of moves. The menu is `{id}-moves-panel` and a move is `{id}-moves-option-{move}`. For tabs, `{id}` is the test ID of `nas-tabs`.'
kind: 'part'
since: '0.4.0'
changed: '0.10.0'
card:
  example: 'reorder-list-columns'
  scale: 0.75
---

> [!NOTE]
> Bind your list to `items`. With the keyboard, it changes at every step, so save the new order when `moved` fires. If your items are objects, set
> `key` and `itemLabel`.

## List

Drag an item by its handle. To move it without dragging, click the handle: a menu moves the item up, down, to the top or to the bottom.

```example
reorder-list-columns
```

## Tabs

Add `nasReorderTabs` to `nas-tabs` to let users reorder tabs, and change the order of your tabs when `moved` fires. To move a tab without
dragging, right-click it: a menu moves it left, right, to the start or to the end. On touch screens, users hold a tab for a moment and
then drag it, or keep holding until the menu opens.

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
| Shift + F10                 | Opens a tab's menu of moves.    |

## Accessibility

Screen readers hear how to move an item or a tab, and where it ends up. Everything you can drag also moves with a click and with the
keyboard. You can change the text with `words.reorder`.

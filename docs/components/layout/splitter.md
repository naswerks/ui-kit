---
title: 'Splitter'
description: 'Two panels with a divider that users can drag or click to resize.'
order: 3
keywords:
  - 'splitter'
  - 'split view'
  - 'resizable panes'
  - 'separator'
  - 'divider'
api:
  - 'NasSplitter'
  - 'NasSplitterPreset'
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
  - name: 'split-moves'
    desc: 'The menu that the divider opens.'
testIds:
  - name: '{id}'
    desc: 'The divider.'
  - name: '{id}-moves'
    desc: 'The menu that the divider opens. The menu is `{id}-moves-panel` and an item is `{id}-moves-option-{item}`.'
kind: 'part'
since: '0.4.0'
changed: '0.13.0'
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

## Sizes with a name

Click the divider, without dragging, to open its menu. It moves the divider one `step` at a time, and stays open so you can click again.
Set `presets` to add your own sizes to the menu, each with a name.

```example
splitter-presets
```

## Hide a panel

Set `collapsed` to `'start'` or `'end'` to hide that panel and the divider. The other panel fills the space, and the size is kept for when
the panel shows again. [Recipes](../../guide/usage/recipes.md#a-panel-beside-the-page) uses it for a panel beside every page.

## Keyboard

| Key            | What it does                 |
| -------------- | ---------------------------- |
| Arrow keys     | Move the divider by `step`.  |
| Home and End   | Move it as far as it can go. |
| Enter or Space | Open the menu of sizes.      |

## Accessibility

The divider is a `separator` that tells screen readers its position as a percentage. Users can resize the panels by dragging, by clicking
the divider and with the keyboard.

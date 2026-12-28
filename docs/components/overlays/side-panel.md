---
title: 'Side panel'
description: 'A panel that slides in from the side of the screen.'
order: 2
keywords:
  - 'side panel'
  - 'drawer'
  - 'sheet'
  - 'details pane'
  - 'filters'
api:
  - 'NasSidePanel'
  - 'NasSidePanelWidth'
slots:
  - name: '*'
    desc: "The content of the panel. It scrolls when it's too tall for the screen."
  - name: '[panel-actions]'
    desc: 'The buttons at the bottom.'
  - name: '[panel-badges]'
    desc: 'Badges next to the heading.'
  - name: '[panel-icon]'
    desc: 'An icon before the heading.'
parts:
  - name: 'side-panel'
    desc: 'The panel.'
  - name: 'side-panel-body'
    desc: 'The content, which scrolls.'
  - name: 'side-panel-actions'
    desc: 'The buttons at the bottom.'
  - name: 'side-panel-backdrop'
    desc: 'The area behind a modal panel. Clicking it closes the panel.'
testIds:
  - name: '{id}'
    desc: 'The panel.'
  - name: '{id}-title'
    desc: 'The heading.'
  - name: '{id}-close'
    desc: 'The close button.'
kind: 'part'
since: '0.2.0'
card:
  example: 'side-panel-filters'
---

> [!NOTE]
> The panel opens over the side of the page. Set `[modal]="false"` to let users keep working in the rest of it. Add `panel-actions` to the buttons
> that go at the bottom. With [`touch.css`](../../guide/customize/customize.md#stylesheets), the panel opens from the bottom of the screen on phones.

## Filters

The first panel is modal. The second one leaves the list usable.

```example
side-panel-filters
```

## Keyboard

Focus moves into the panel when it opens. Escape closes it. If the panel isn't modal, Escape only works while focus is inside it. In a modal
panel, Tab stays inside, and focus goes back to where it was when the panel closes.

## Accessibility

The panel uses its heading as its name.

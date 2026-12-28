---
title: 'Tabs'
description: 'Splits a page into sections that users can switch between.'
order: 1
keywords:
  - 'tabs'
  - 'tab panel'
  - 'sections'
  - 'tablist'
  - 'overflow'
  - 'close tab'
api:
  - 'NasTabs'
  - 'NasTab'
  - 'NasTabsVariant'
  - 'NasTabPanel'
  - 'NasTabEnd'
  - 'NasTabEndContext'
parts:
  - name: 'tab'
    desc: 'A tab.'
  - name: 'tabs-row'
    desc: 'The tabs and the scroll buttons.'
  - name: 'tabs'
    desc: 'The list of tabs.'
  - name: 'tab-end'
    desc: 'Your own content next to a tab, such as a close button.'
  - name: 'tabs-scroll-back'
    desc: 'The button that scrolls back to the first tabs.'
  - name: 'tabs-scroll-on'
    desc: 'The button that scrolls to the next tabs.'
testIds:
  - name: '{id}'
    desc: 'The list of tabs.'
  - name: '{id}-tab-{tab id}'
    desc: 'A tab.'
classnames:
  component:
    - class: 'tabs'
      desc: 'A list of tabs. It stays on one line on phones.'
  part:
    - class: 'tab'
      desc: 'A tab.'
kind: 'part'
since: '0.1.0'
changed: '0.4.0'
card:
  example: 'tabs-border'
---

> [!NOTE]
> Put the content of the open tab in an element with `[nasTabPanel]="tabs"`, where `#tabs` is the tabs component. Use a `@switch` to choose
> what to show, with the first tab's content in `@default`.

> [!TIP]
> Set `queryParam` to keep the open tab in the URL, so users can share a link to it.

## Basic

```example
tabs-border
```

## On a card

The open tab connects to the card below it. Tabs can also show a count.

```example
tabs-lift
```

## Many tabs

If the tabs don't fit, the row scrolls. There's a button at each end for the mouse, and touch users can swipe. The close button on
these tabs is added with `<ng-template nasTabEnd let-tab>`. You also add the Delete key yourself, as
[Workspace tabs](../../guide/usage/recipes.md#workspace-tabs) shows.

```example
tabs-documents
```

Set `wrap` to use a second line instead of scrolling. With [`touch.css`](../../guide/customize/customize.md#stylesheets), phones still use one line that scrolls.

```example
tabs-wrap
```

## Link tabs

Links that look like tabs, with daisyUI's `tabs` and `tab` classes.

```example
class-tab-row
```

These tabs are links, so the current one has `aria-current="page"`. To switch content on the same page, use the component above.

[daisyUI's tab](https://daisyui.com/components/tab/) lists every style and size. With `refinements.css`, tabs that aren't selected are easier
to read. With `touch.css`, they stay on one line on phones.

## Keyboard

| Key            | What it does                       |
| -------------- | ---------------------------------- |
| Tab            | Moves into the tabs and out again. |
| Left and Right | Move between tabs.                 |
| Home and End   | Move to the first or last tab.     |
| Enter or Space | Opens the focused tab.             |

## Accessibility

It uses the `tablist`, `tab` and `tabpanel` roles. The scroll buttons are hidden from screen readers, because the arrow
keys do the same. If you add a close button, give it `tabindex="-1"` and `aria-hidden="true"`, and let the Delete key close the tab.

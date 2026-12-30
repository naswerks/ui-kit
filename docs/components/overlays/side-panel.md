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
  - 'width'
  - 'resize'
  - 'resizable'
  - 'back button'
api:
  - 'NasSidePanel'
  - 'NasSidePanelPreset'
  - 'NasSidePanelWidth'
slots:
  - name: '*'
    desc: "The content of the panel. It scrolls when it's too tall for the screen."
  - name: '[panel-actions]'
    desc: 'The buttons at the bottom.'
  - name: '[panel-badges]'
    desc: 'Badges next to the heading.'
  - name: '[panel-header-actions]'
    desc: 'Buttons at the end of the header, before the close button.'
  - name: '[panel-icon]'
    desc: 'An icon before the heading, or a back button.'
parts:
  - name: 'side-panel'
    desc: 'The panel.'
  - name: 'side-panel-body'
    desc: 'The content, which scrolls.'
  - name: 'side-panel-actions'
    desc: 'The buttons at the bottom.'
  - name: 'side-panel-backdrop'
    desc: 'The area behind a modal panel. Clicking it closes the panel.'
  - name: 'side-panel-resize'
    desc: 'The handle at the inner edge of a resizable panel.'
  - name: 'side-panel-moves'
    desc: 'The menu that the handle opens.'
testIds:
  - name: '{id}'
    desc: 'The panel.'
  - name: '{id}-title'
    desc: 'The heading.'
  - name: '{id}-close'
    desc: 'The close button.'
  - name: '{id}-resize'
    desc: 'The resize handle.'
  - name: '{id}-resize-moves'
    desc: 'The menu that the handle opens. The menu is `{id}-resize-moves-panel` and an item is `{id}-resize-moves-option-{item}`.'
kind: 'part'
since: '0.2.0'
changed: '0.13.0'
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

## Record

A panel with a width of its own, buttons in its header and a back button. Open the panel and click a line.

```example
side-panel-record
```

### Your own width

`width` picks one of four widths. For any other width, set `--nas-side-panel-width` on the panel. A percentage is a share of the screen's
width:

```html
<nas-side-panel heading="Invoice 1042" class="[--nas-side-panel-width:40%]">…</nas-side-panel>
```

The panel is never wider than the screen, and on a phone it still fills the width.

## Resizable

Add `resizable` to let users change the width. They can drag the panel's inner edge, use the arrow keys, or click the edge for a menu.

```example
side-panel-resizable
```

- `presets` adds widths with a name to that menu, such as Narrow and Wide.
- `minWidth` and `maxWidth` set the limits, in pixels. The panel is never wider than the screen with a small margin.
- `resizeStep` is how far an arrow key moves the edge.
- `storageKey` remembers the width in the browser. To save it somewhere else, use `(resized)`, which emits the width in pixels.

<!-- code
import type { NasSidePanelPreset } from '@naswerks/ui-kit/side-panel';
  readonly widths: NasSidePanelPreset[] = [{ label: 'Narrow', width: 320 }, { label: 'Wide', width: 640 }];
  save(width: number): void {}
-->

```html
<nas-side-panel heading="Notes" resizable storageKey="notes-width" [presets]="widths" [minWidth]="320" (resized)="save($event)">
  …
</nas-side-panel>
```

Until a user resizes it, the panel has the width from `width` or `--nas-side-panel-width`. On a phone the panel fills the width and has no
handle.

### Buttons in the header

Add `panel-header-actions` to a button that belongs in the header. It goes at the end, before the close button. Give an icon button an
`aria-label`.

### A back button

The icon slot is before the heading, so a back button goes there:

<!-- code
  back(): void {}
-->

```html
<nas-side-panel heading="Hosting" context="Invoice 1042">
  <button
    panel-icon
    type="button"
    class="btn btn-ghost btn-sm btn-square text-base-content"
    aria-label="Back to the invoice"
    (click)="back()"
  >
    <nas-glyph name="back" class="h-4 w-4" />
  </button>
</nas-side-panel>
```

## Keyboard

Focus moves into the panel when it opens. Escape closes it. If the panel isn't modal, Escape only works while focus is inside it. In a modal
panel, Tab stays inside, and focus goes back to where it was when the panel closes.

The handle of a resizable panel is the last Tab stop in the panel:

| Key                   | What it does                                      |
| --------------------- | ------------------------------------------------- |
| Left and Right arrows | Move the edge that way, by `resizeStep`.          |
| Home and End          | Make the panel as narrow or as wide as it can be. |
| Enter or Space        | Open the menu of widths.                          |

## Accessibility

The panel uses its heading as its name. The buttons in its header are reached with Tab, in the order you see them: the back button, your
buttons, then the close button.

The handle of a resizable panel is a `separator` that tells screen readers the panel's width in pixels. Users can resize the panel by
dragging, by clicking the handle and with the keyboard.

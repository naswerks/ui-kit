---
title: 'Dialog'
description: 'A modal dialog with a heading, scrolling content and buttons.'
order: 1
keywords:
  - 'dialog'
  - 'modal'
  - 'popup'
  - 'window'
  - 'busy'
  - 'close guard'
  - 'must answer'
  - 'header'
  - 'close'
  - 'modal band'
api:
  - 'NasDialog'
  - 'NasDialogSize'
  - 'NasModalBand'
  - 'NasHeadingLevel'
slots:
  - name: '*'
    desc: "Dialog: the content of the dialog. It scrolls when it's too tall for the screen."
  - name: '[dialog-actions]'
    desc: 'Dialog: the buttons at the bottom: the main action first, then Cancel.'
  - name: '[dialog-badges]'
    desc: 'Dialog: badges next to the heading.'
  - name: '[dialog-icon]'
    desc: 'Dialog: an icon before the heading.'
  - name: '[dialog-header-actions]'
    desc: 'Dialog: buttons at the end of the header, before the close button.'
  - name: '[band-icon]'
    desc: 'Modal band: an icon before the title.'
  - name: '[band-badges]'
    desc: 'Modal band: badges next to the title.'
  - name: '[band-actions]'
    desc: 'Modal band: buttons at the end of the header, before the close button.'
parts:
  - name: 'dialog-box'
    desc: 'The dialog itself.'
  - name: 'dialog-body'
    desc: 'The content, which scrolls.'
  - name: 'dialog-actions'
    desc: 'The buttons at the bottom.'
  - name: 'dialog-backdrop'
    desc: 'The area behind the dialog. Clicking it closes the dialog, unless `closeOnOutsideClick` is off.'
  - name: 'live-region'
    desc: 'Where messages are announced while the dialog is open.'
  - name: 'modal-band'
    desc: 'The header.'
  - name: 'band-icon'
    desc: 'Your icon.'
  - name: 'band-badges'
    desc: 'The badges next to the title.'
  - name: 'band-context'
    desc: 'The text next to the title.'
  - name: 'band-actions'
    desc: 'Your buttons at the end of the header.'
testIds:
  - name: '{id}'
    desc: 'Dialog: the dialog.'
  - name: '{id}-title'
    desc: 'Dialog: the heading. Modal band: the title.'
  - name: '{id}-close'
    desc: 'Dialog: the close button. Modal band: the close button.'
classnames:
  component:
    - class: 'modal'
      desc: 'Opens from the bottom of the screen on phones.'
  part:
    - class: 'modal-box'
      desc: 'Fills the width on phones.'
    - class: 'modal-action'
      desc: 'Stays visible at the bottom on phones.'
kind: 'part'
since: '0.1.0'
changed: '0.11.0'
card:
  example: 'modal-band-act'
---

## Usage

Open it with `show()`. Add `dialog-actions` to each button that should go at the bottom.

Set `busy` while you save. The dialog then stays open until you're done, so the user can't close it halfway. Use `aria-disabled` instead of
`disabled` on the button, so it keeps focus, and ignore more clicks yourself while it's busy.

### Rename

Click Save, then try to close the dialog before it finishes.

```example
dialog-rename
```

### A dialog that must be answered

Set `[closable]="false"` when the user has to choose before going on. The dialog then has no close button, and Escape and a click
outside it do nothing. Only your own buttons close it, so give it one for each answer.

```example
dialog-answer
```

### A dialog that keeps what was typed

Set `[closeOnOutsideClick]="false"` on a dialog with a form in it, so that a click next to it doesn't lose the user's work. Escape and the
close button still close it.

```html
<nas-dialog heading="Add a customer" [closeOnOutsideClick]="false">…</nas-dialog>
```

### Buttons in the header

Add `dialog-header-actions` to a button that belongs in the header. It goes at the end, before the close button. Give an icon button an
`aria-label`.

## Modal band

The header of a dialog, with an icon, a title and a close button.

The kit's [dialog](#usage) and [record view](record-view.md) already have this header. Use it when you build your own `<dialog>`. It also
gives your dialog its name for screen readers, unless you set an `aria-label` yourself.

### Action

```example
modal-band-act
```

### Record

The ID next to the title is shown in a monospace font.

```example
modal-band-record
```

## Modal class

A native `<dialog>` with daisyUI's `modal` class. In most cases the [dialog](#usage) component is easier to use.

Open it in a narrow window to see the phone version.

```example
class-modal-sheet
```

With `touch.css`, a modal on a phone opens from the bottom of the screen, fills the width, scrolls inside and keeps its buttons visible.
[daisyUI's modal](https://daisyui.com/components/modal/) lists every class.

## Keyboard

**Dialog.**

| Key    | What it does                                              |
| ------ | --------------------------------------------------------- |
| Tab    | Moves between controls. Focus stays in the dialog.        |
| Escape | Closes the dialog, unless it's busy or `closable` is off. |

When the dialog opens, focus goes to the element with `autofocus`, or to the first control. When it closes, focus goes back to where it was.

**Modal band.** Tab moves to the close button. Enter or Space emits `dismiss`, and you close the dialog.

## Accessibility

**Dialog.** The dialog uses its heading as its name. Toasts are still announced while it's open. With `closable` off, focus stays in
the dialog and your own buttons are the only way out.

**Modal band.** The title is a heading. Set `level` to change which one. While you save, set `dismissDisabled` to turn off the close button and
`dismissReason` to say why. Set `dismissHidden` to remove the close button when only your own buttons close the dialog.

---
title: 'Record view'
description: 'A dialog for viewing the details of one record.'
order: 4
keywords:
  - 'dialog'
  - 'modal'
  - 'view'
  - 'record'
  - 'details'
api:
  - 'NasRecordView'
slots:
  - name: '*'
    desc: 'Your content.'
  - name: '[band-icon]'
    desc: 'An icon before the title.'
  - name: '[view-badges]'
    desc: 'Badges next to the title.'
  - name: '[view-actions]'
    desc: 'Buttons at the bottom, before Close.'
parts:
  - name: 'live-region'
    desc: 'Where messages are announced while the dialog is open.'
testIds:
  - name: '{id}'
    desc: 'The dialog.'
  - name: '{id}-title'
    desc: 'The title.'
  - name: '{id}-close'
    desc: 'The close button at the top.'
  - name: '{id}-cancel'
    desc: 'The Close button at the bottom.'
kind: 'part'
since: '0.1.0'
card:
  example: 'record-view-closed'
---

> [!NOTE]
> Open it with `show()`. Put the content inside an `@if`, so nothing loads until the dialog opens.

## Customer details

```example
record-view-closed
```

## Keyboard

Escape closes the dialog and returns focus to where it was. Tab stays inside while it's open.

## Accessibility

It's a modal `<dialog>` that uses its title as its name. Clicking outside also closes it.

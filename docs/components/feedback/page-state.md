---
title: 'Page state'
description: 'Shows the right state for a page: loading, error, empty, no access or your content.'
order: 7
keywords:
  - 'loading'
  - 'empty state'
  - 'error state'
  - 'no access'
  - 'page states'
api:
  - 'NasPageState'
  - 'pageStateOf'
  - 'NasPageStateArm'
  - 'NasPageStateFacts'
slots:
  - name: '*'
    desc: 'Your content.'
  - name: '[state-action]'
    desc: 'A button for the empty state.'
parts:
  - name: 'page-loading'
    desc: 'The loading state.'
  - name: 'page-error'
    desc: 'The error state.'
  - name: 'page-empty'
    desc: 'The empty state.'
  - name: 'page-denied'
    desc: 'The no-access state.'
testIds:
  - name: '{id}-loading'
    desc: 'The loading state.'
  - name: '{id}-error'
    desc: 'The error state, with Retry.'
  - name: '{id}-empty'
    desc: 'The empty state.'
  - name: '{id}-denied'
    desc: 'The no-access state.'
kind: 'part'
since: '0.2.0'
card:
  example: 'page-state-empty'
  scale: 0.75
---

> [!NOTE]
> Tell it what you know and it picks the state. Content that is already on screen stays there while it reloads. If a reload fails, the
> content stays too, so show that error yourself, such as with a [toast](toast.md).

> [!NOTE]
> Set `answered` to `false` until your data has loaded once. Without it, the empty state shows before loading starts.

## Error

```example
page-state-error
```

## Empty

```example
page-state-empty
```

## Keyboard

Tab moves to Retry, or to the button of the empty state.

## Accessibility

Screen readers hear each state as it appears. Errors are read right away.

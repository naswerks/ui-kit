---
title: 'Alert'
description: 'Shows a message on the page, with optional details and buttons.'
order: 1
keywords:
  - 'alert'
  - 'banner'
  - 'error'
  - 'warning'
  - 'message'
  - 'notification'
api:
  - 'NasAlertBanner'
  - 'NasAlertKind'
  - 'NasAlertLook'
slots:
  - name: '[banner-details]'
    desc: 'More information under the message.'
  - name: '[banner-actions]'
    desc: 'Your own buttons, next to Retry.'
parts:
  - name: 'alert-text'
    desc: 'The message and its details.'
  - name: 'alert-details'
    desc: 'The details under the message.'
  - name: 'alert-actions'
    desc: 'Retry, your own buttons and the close button.'
  - name: 'alert-close'
    desc: 'The close button.'
testIds:
  - name: '{id}'
    desc: 'The banner.'
  - name: '{id}-retry'
    desc: 'The retry button.'
  - name: '{id}-close'
    desc: 'The close button.'
classnames:
  component:
    - class: 'alert'
      desc: 'An alert.'
  style:
    - class: 'alert-soft'
      desc: 'Text that is easier to read.'
    - class: 'alert-outline'
      desc: 'Text that is easier to read.'
    - class: 'alert-dash'
      desc: 'Text that is easier to read.'
kind: 'part'
since: '0.1.0'
changed: '0.2.0'
card:
  example: 'alert-banner-error'
---

> [!NOTE]
> Set `closable` to add a close button, and clear the message when it emits `dismiss`. Use `look="site"` for a banner across the top of the
> whole app. It stays visible above open dialogs.

## Error

```example
alert-banner-error
```

## Warning

```example
alert-banner-warning
```

## With a button

```example
alert-banner-info-retryable
```

## Success

This one can be closed.

```example
alert-banner-success
```

## With details

```example
alert-banner-details
```

## Alert class

A message with daisyUI's `alert` class, for one that needs no buttons.

```example
class-alert-statuses
```

[daisyUI's alert](https://daisyui.com/components/alert/) lists every style and color. With `refinements.css`, the text of soft, outline and
dash alerts is easier to read.

## Keyboard

Tab moves to Retry and the close button. Enter or Space presses them.

## Accessibility

Errors use `role="alert"`, so screen readers read them right away. Other messages use `role="status"` and wait their turn.

---
title: 'Copy button'
description: 'A button that copies text to the clipboard and confirms it.'
order: 4
keywords:
  - 'copy'
  - 'clipboard'
  - 'button'
api:
  - 'NasCopyButton'
parts:
  - name: 'copy-status'
    desc: 'Where screen readers hear that the text was copied.'
  - name: 'copy-glyph'
    desc: 'The copy icon.'
  - name: 'copied-glyph'
    desc: 'The check icon shown after copying.'
  - name: 'copy-failed-glyph'
    desc: 'The icon shown if copying failed.'
  - name: 'copy-label'
    desc: 'The text next to the icon.'
testIds:
  - name: '{id}'
    desc: 'The button.'
kind: 'part'
since: '0.1.0'
card:
  example: 'copy-button-copy-all'
---

## Icon only

```example
copy-button-row
```

## With text

```example
copy-button-copy-all
```

## Keyboard

Enter or Space copies the text. If there's nothing to copy, the button is disabled.

## Accessibility

Screen readers hear "Copied", or that copying failed.

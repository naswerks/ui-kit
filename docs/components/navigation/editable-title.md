---
title: 'Editable title'
description: 'A title that users can click to rename.'
order: 5
keywords:
  - 'rename'
  - 'inline edit'
  - 'title'
  - 'name'
api:
  - 'NasEditableTitle'
  - 'NasTitleSize'
parts:
  - name: 'title-button'
    desc: "The title when it isn't being edited."
  - name: 'title-field'
    desc: 'The text input.'
  - name: 'title-cancel'
    desc: 'The cancel button on touch screens.'
  - name: 'title-refusal'
    desc: 'The error message under the input.'
  - name: 'title-text'
    desc: "The title when it can't be edited."
testIds:
  - name: '{id}'
    desc: 'The title.'
  - name: '{id}-input'
    desc: 'The text input.'
  - name: '{id}-cancel'
    desc: 'The cancel button.'
kind: 'part'
since: '0.1.0'
card:
  example: 'editable-title-rest'
---

## Editable

Click the title to rename it. Set `busy` while you save the new name. Without it, the input closes right away and can't show a `refusal`.

```example
editable-title-rest
```

## Read-only

If the user can't rename it, it's plain text.

```example
editable-title-plain
```

## Keyboard

| Key            | What it does                            |
| -------------- | --------------------------------------- |
| Enter or Space | Starts editing, with the text selected. |
| Enter          | Saves the new name.                     |
| Escape         | Cancels.                                |

Clicking somewhere else also saves. If the title changes while someone is typing, their text is discarded.

## Accessibility

Screen readers hear a button named "Rename" with the title. If the new name is rejected, the message is read out right away.

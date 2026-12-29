---
title: 'Bullet list'
description: 'Lets users write a list, with one text box per item.'
order: 12
keywords:
  - 'bullet list'
  - 'list editor'
  - 'rich text'
  - 'notes'
  - 'items'
  - 'html'
  - 'list'
  - 'sanitize'
  - 'list to html'
api:
  - 'NasBulletList'
  - 'NasBulletSlot'
  - 'NasBulletSlotContext'
  - 'listToHtml'
  - 'htmlToList'
parts:
  - name: 'bullet-list'
    desc: 'The list.'
  - name: 'bullet-item'
    desc: 'One item.'
  - name: 'bullet-handle'
    desc: 'The handle of an item, to drag or to click.'
  - name: 'bullet-moves'
    desc: 'The menu that a handle opens.'
  - name: 'bullet-text'
    desc: 'The text box of an item.'
  - name: 'bullet-slot'
    desc: 'Your own content next to the current item.'
  - name: 'bullet-add'
    desc: 'The button that adds an item.'
  - name: 'bullet-said'
    desc: 'Where screen readers hear that an item moved.'
testIds:
  - name: '{id}'
    desc: 'Bullet list: the list.'
  - name: '{id}-item-{n}'
    desc: 'Bullet list: the text box at position n, starting at 1.'
  - name: '{id}-add'
    desc: 'Bullet list: the Add button.'
  - name: '{id}-moves'
    desc: 'Bullet list: the menu that a handle opens. The menu is `{id}-moves-panel` and a move is `{id}-moves-option-{move}`.'
kind: 'part'
since: '0.4.0'
changed: '0.11.0'
card:
  example: 'bullet-list-steps'
  scale: 0.9
---

## Usage

The value is an array of texts. To store it as HTML, use [`listToHtml` and `htmlToList`](#list-to-html).

Set `maxLength` to limit the number of items. A signal form's `maxLength` rule on the list sets it for you. Pasting can still add more
items, so check it in your form too.

Set `itemMaxLength` to limit the characters in one item. Typing stops at the limit, and a paste is cut to fit each item it fills. A value
your code sets is never cut.

### Steps

Press Enter in the middle of an item to split it in two. Drag an item by its handle, or click the handle for a menu that moves it.

```example
bullet-list-steps
```

### With bullets

Set `bullets` to show a bullet before each item.

```example
bullet-list-bullets
```

### Without handles

Set `handles` to `false` to hide the handles. Alt with the arrow keys still moves an item.

```example
bullet-list-plain
```

### With your own content

This example shows a character count next to the current item. Under the list it prints the HTML it would save, from
[`listToHtml`](#list-to-html).

```example
bullet-list-notes
```

## List to HTML

Converts a list of texts to HTML and back.

`listToHtml` turns an array of texts into a `<ul>`, and `htmlToList` turns HTML back into an array. Use them to store the value of a
[bullet list](#usage).

```ts
import { htmlToList, listToHtml } from '@naswerks/ui-kit/forms/bullet-list';

const html = listToHtml(['Faster export', 'A clearer error']);
// '<ul><li>Faster export</li><li>A clearer error</li></ul>'
const items = htmlToList(html);
// ['Faster export', 'A clearer error']
```

Text is escaped, and scripts and images in the HTML are never loaded. `htmlToList` only works in the browser.

## Keyboard

| Key              | What it does                                                        |
| ---------------- | ------------------------------------------------------------------- |
| Enter            | Adds an item, or splits the current one.                            |
| Backspace        | Removes an empty item.                                              |
| Up and Down      | Move to the item above or below, from the start or end of the text. |
| Alt + Up or Down | Moves the current item.                                             |

Pasting several lines creates an item for each one.

## Accessibility

Each text box is named by its position, such as "Item 2 of 5". Screen readers hear when an item moves. A handle is a button named "Move
item 2". It isn't a tab stop, because Alt with the arrow keys moves an item from its text box.

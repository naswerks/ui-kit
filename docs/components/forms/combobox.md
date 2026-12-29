---
title: 'Combobox'
description: 'A text input with suggestions. Users can pick one or type their own text.'
order: 6
keywords:
  - 'combobox'
  - 'autocomplete'
  - 'suggestions'
  - 'typeahead'
  - 'search'
api:
  - 'NasCombobox'
  - 'NasSuggest'
parts:
  - name: 'combobox-field'
    desc: 'The text input.'
  - name: 'combobox-list'
    desc: 'The suggestions.'
  - name: 'list-cut'
    desc: 'How many more suggestions there are.'
  - name: 'list-busy'
    desc: 'The loading message.'
  - name: 'list-failed'
    desc: 'The error message.'
  - name: 'list-empty'
    desc: 'The message when no suggestion matches.'
  - name: 'list-retry'
    desc: 'The Retry row.'
  - name: 'list-all'
    desc: 'The option that uses the text as typed.'
testIds:
  - name: '{id}'
    desc: 'The text input.'
  - name: '{id}-panel'
    desc: 'The list.'
  - name: '{id}-option-{key}'
    desc: 'An option, by its key.'
  - name: '{id}-all'
    desc: 'The option that uses the text as typed.'
  - name: '{id}-retry'
    desc: 'The Retry row.'
kind: 'part'
since: '0.1.0'
changed: '0.11.0'
card:
  example: 'combobox-cities'
---

> [!NOTE]
> The value is the text itself. If users should only pick from a list, use the [select](select.md). It opens a search box when it has more
> than ten options.

## Suggestions

The user picks a suggestion or types their own text. Either way, the text is the value.

```example
combobox-cities
```

## Filter phrases

Suggestions can show what a box understands. This filter suggests its phrases under headings, each with a note. `mono` sets them in a
monospace font.

```example
combobox-patterns
```

## When nothing matches

Set `noMatchText` to tell the user that the text matches no suggestion. The list shows the message when the user stops typing. Without it,
no list opens for a text that matches nothing.

```example
combobox-no-match
```

The user can still keep the text, because the text is the value. With `suggest`, the message shows when the answer for the text has no
options. If you load the options yourself, set `loading` as soon as `query` fires, so the message waits for them.

## Search on a server

Pass a `suggest` function that takes the text and an `AbortSignal`, and returns the matching options. It's called when the list opens and
when the user stops typing. Pass the signal to `fetch` to cancel older requests. Late answers are ignored either way. If a request
fails, the list shows a Retry button.

```example
combobox-people
```

If you'd rather load the options yourself, listen to `query` and set `options`, `loading` and `failed`. Load them again when `retry` fires. Set
`match="given"`, or the list only shows the options that contain the text.

## Keyboard

| Key         | What it does                      |
| ----------- | --------------------------------- |
| Down        | Opens the list.                   |
| Up and Down | Move through the suggestions.     |
| Enter       | Picks the highlighted suggestion. |
| Escape      | Closes the list.                  |

Nothing is highlighted until you use the arrow keys, so Enter never replaces your text by accident.

## Accessibility

Focus stays in the text input. Screen readers hear when suggestions are loading, when they fail, when nothing matches, and when there are
more than the list shows.

---
title: 'Select'
description: 'Lets users pick one option from a list.'
order: 2
keywords:
  - 'select'
  - 'dropdown'
  - 'picker'
  - 'listbox'
  - 'form control'
  - 'autocomplete'
  - 'server search'
api:
  - 'NasSelect'
parts:
  - name: 'select-trigger'
    desc: 'The button that opens the list.'
  - name: 'select-label'
    desc: 'The label of the selected option.'
  - name: 'placeholder'
    desc: 'The placeholder.'
  - name: 'select-list'
    desc: 'The list.'
  - name: 'option-label'
    desc: 'The label of an option.'
  - name: 'option-note'
    desc: "The note of an option, or why it's disabled."
  - name: 'select-search'
    desc: 'The search input.'
  - name: 'select-stale'
    desc: 'A selected value that is no longer an option.'
  - name: 'select-fix'
    desc: 'The Fix button next to a value that is no longer an option.'
  - name: 'select-clear'
    desc: 'The clear button.'
  - name: 'list-busy'
    desc: 'The loading message.'
  - name: 'list-failed'
    desc: 'The error message.'
  - name: 'list-empty'
    desc: 'The message when there are no options.'
  - name: 'list-retry'
    desc: 'The Retry button.'
testIds:
  - name: '{id}'
    desc: 'The button that opens the list.'
  - name: '{id}-panel'
    desc: 'The list.'
  - name: '{id}-option-{key}'
    desc: 'An option, by its key.'
  - name: '{id}-search'
    desc: 'The search input.'
  - name: '{id}-fix'
    desc: 'The Fix button.'
  - name: '{id}-clear'
    desc: 'The clear button.'
  - name: '{id}-retry'
    desc: 'The Retry button.'
kind: 'part'
since: '0.1.0'
changed: '0.11.0'
card:
  example: 'select-field'
---

> [!NOTE]
> For a short list of plain options, a native `<select class="select">` is enough: see [Input](input.md). Use `nas-select` for a
> search input, headings, notes, a reason why an option is disabled, or options loaded from a server.

> [!NOTE]
> It works with signal forms, reactive forms, `ngModel` and `[(value)]`. If your values are objects, also set `key` to a function that returns a
> unique text for each one.

## Example

Options can have headings, notes and a reason why they're disabled.

```example
select-field
```

## Placeholder

```example
select-placeholder
```

## Compact

Set `variant="pill"` in a toolbar or header.

```example
select-pill
```

## With search

A search input shows up when there are more than ten options. Set `search` to `true` or `false` to decide yourself.

```example
select-search
```

## Search on a server

Pass a `suggest` function that takes the text and an `AbortSignal`, and returns the matching options. It's called when the list opens and
when the user stops typing. Pass the signal to `fetch` to cancel older requests. Late answers are ignored either way. Use `pickedOptions` to
give the label of a value that is already selected.

```example
select-server
```

If you load the options yourself, set `loading` while you wait and `failed` if it doesn't work. The list then shows a message or a Retry button.
When `retry` fires, load them again.

## Missing option

If the selected value isn't in the list any more, it still shows, with a Fix button that opens the list. Use `staleLabel` to give it a readable
name. This doesn't work with `suggest`, or before the options have loaded.

```example
select-stale
```

## Clearable

```example
select-clearable
```

## Keyboard

| Key                  | What it does                                  |
| -------------------- | --------------------------------------------- |
| Enter, Space or Down | Opens the list.                               |
| Up and Down          | Move through the options.                     |
| A letter             | Jumps to the next option that starts with it. |
| Enter or Space       | Selects the option.                           |
| Escape               | Closes the list.                              |

If the list has a search input, focus goes there when it opens. Typing then filters the list, and only Enter selects. On touch screens focus
stays on the button, so the keyboard doesn't cover the list.

## Accessibility

It's a `combobox` named by its label and the selected option. Screen readers hear when options are loading or can't be loaded, and when
the list has no options.

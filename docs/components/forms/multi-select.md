---
title: 'Multi-select'
description: 'Lets users pick several options from a list.'
order: 5
keywords:
  - 'multi-select'
  - 'multiple'
  - 'checkboxes'
  - 'chips'
  - 'remove'
  - 'tags'
  - 'select all'
  - 'search'
  - 'server search'
api:
  - 'NasMultiSelect'
parts:
  - name: 'multi-select-trigger'
    desc: 'The button that opens the list.'
  - name: 'multi-select-list'
    desc: 'The list.'
  - name: 'multi-select-search'
    desc: 'The search input.'
  - name: 'multi-select-stale'
    desc: 'A selected value that is no longer an option.'
  - name: 'multi-select-fix'
    desc: 'The Fix button next to values that are no longer options.'
  - name: 'multi-select-summary'
    desc: 'The number of selected options.'
  - name: 'multi-select-remove'
    desc: 'The remove button of a selected option.'
  - name: 'list-all'
    desc: 'The Select all option.'
  - name: 'list-busy'
    desc: 'The loading message.'
  - name: 'list-failed'
    desc: 'The error message.'
  - name: 'list-empty'
    desc: 'The message when there are no options.'
  - name: 'list-retry'
    desc: 'The Retry button.'
  - name: 'placeholder'
    desc: 'The text shown when nothing is selected.'
testIds:
  - name: '{id}'
    desc: 'The button that opens the list.'
  - name: '{id}-panel'
    desc: 'The list.'
  - name: '{id}-option-{key}'
    desc: 'An option, by its key.'
  - name: '{id}-search'
    desc: 'The search input.'
  - name: '{id}-all'
    desc: 'The Select all option.'
  - name: '{id}-fix'
    desc: 'The Fix button.'
  - name: '{id}-remove-{key}'
    desc: 'The remove button of a selected option, by its key.'
  - name: '{id}-retry'
    desc: 'The Retry button.'
kind: 'part'
since: '0.1.0'
changed: '0.11.0'
card:
  example: 'multi-select-roles'
---

## Example

One of these roles is locked, so it can't be removed.

```example
multi-select-roles
```

## Placeholder

```example
multi-select-none
```

## Remove buttons

Set `removable` to add a remove button to each selected option. A click removes that option, and the list stays as it is, open or closed.
A locked option has no remove button. A selected value that is no longer an option has one too, so the user can remove it there.

```example
multi-select-removable
```

## Search and select all

Set `selectAll` to add a Select all option. It only applies to the options that match your search. Set `[summaryAfter]="3"` to show a count
when more than three are selected.

```example
multi-select-teams
```

## Search on a server

Pass a `suggest` function to load options when the list opens and as the user types. Use `pickedOptions` to give the labels of values that are already selected.

```example
multi-select-server
```

If you load the options yourself, set `loading` while you wait and `failed` if it doesn't work, and load them again when `retry` fires. Selected
values that aren't in the list any more
are kept and marked, until the user removes them.

## Missing options

If a selected value isn't in the list any more, it still shows, with a Fix button that opens the list. The value is the first option there, so
the user can clear it. This doesn't work with `suggest`, or before the options have loaded.

## Keyboard

| Key                  | What it does                 |
| -------------------- | ---------------------------- |
| Enter, Space or Down | Opens the list.              |
| Up and Down          | Move through the options.    |
| Enter or Space       | Selects or clears an option. |
| Escape               | Closes the list.             |

If the list has a search input, focus goes there when it opens. Use Enter to select, because Space types a space.

The remove buttons are for a mouse or a finger. With the keyboard, open the list and clear the option.

## Accessibility

Screen readers hear the label with everything that is selected. Locked options and options that are no longer available say so.
Each remove button is named after its option, such as "Remove Admin". Screen readers also hear when a search leaves no options.

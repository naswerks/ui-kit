---
title: 'Loading'
description: 'A centered spinner, or a skeleton, for content that is still loading.'
order: 4
keywords:
  - 'loading'
  - 'spinner'
  - 'progress'
  - 'wait'
  - 'skeleton'
  - 'placeholder'
api:
  - 'NasLoadingSpinner'
parts:
  - name: 'loading-status'
    desc: 'The text for screen readers.'
testIds:
  - name: '{id}'
    desc: 'The box around the spinner while it shows.'
classnames:
  component:
    - class: 'skeleton'
      desc: 'A placeholder for content that is loading.'
kind: 'part'
since: '0.1.0'
card:
  example: 'loading-spinner-loading'
---

## Spinner

```example
loading-spinner-loading
```

## Skeleton

A placeholder in the shape of the content that is loading, with daisyUI's `skeleton` class.

```example
class-skeleton-lines
```

[Tables](../data/table.md#table-state) and [page state](page-state.md) already show a loading state, so you only need this for your own
content. [daisyUI's skeleton](https://daisyui.com/components/skeleton/) shows more shapes.

## Accessibility

Screen readers hear "Loading". To change it, set `words.loadingSpinner.label`.

If the result isn't obvious when loading ends, announce it yourself, such as "12 results" in an element with `role="status"`. You can also set
`aria-busy="true"` on the list or card that is loading. Keep the spinner outside that element so it's still announced.

A skeleton has no text. Put an element with `role="status"` next to it that says what is loading, as the example does.

---
title: 'Progress'
description: 'A progress bar with a label.'
order: 5
keywords:
  - 'progress'
  - 'progress bar'
  - 'upload'
  - 'loading'
api:
  - 'NasProgress'
  - 'NasProgressKind'
parts:
  - name: 'progress'
    desc: 'The progress bar.'
testIds:
  - name: '{id}'
    desc: 'The progress bar.'
kind: 'part'
since: '0.4.0'
card:
  example: 'progress-upload'
---

## With a value

Set `value` to a number from 0 to 100.

```example
progress-upload
```

## Without a value

Leave out the value when you don't know how long something will take.

```example
progress-waiting
```

## Accessibility

It uses the browser's `<progress>` element. Always set a `label`, so screen readers can say what is loading.

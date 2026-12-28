---
title: 'Stat'
description: "daisyUI's stat classes, for showing a few key numbers."
order: 7
keywords:
  - 'stat'
  - 'stats'
  - 'statistic'
  - 'kpi'
  - 'metric'
  - 'figure'
classnames:
  component:
    - class: 'stats'
      desc: 'A row of stats.'
  part:
    - class: 'stat'
      desc: 'One stat.'
    - class: 'stat-title'
      desc: 'The title.'
    - class: 'stat-value'
      desc: 'The number.'
    - class: 'stat-desc'
      desc: 'A short description.'
kind: 'class'
since: '0.1.0'
card:
  example: 'class-stat-figures'
  scale: 0.85
---

## Stat

A few key numbers in a row, with daisyUI's `stats` class.

```example
class-stat-figures
```

Use a `<dl>` with a `<dt>` for each title and a `<dd>` for each number, so screen readers read them together. Format the numbers with
[value](value.md#value).

[daisyUI's stat](https://daisyui.com/components/stat/) lists every class. With `refinements.css`, the title and description are easier to
read.

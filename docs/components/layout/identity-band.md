---
title: 'Identity band'
description: "A bar that shows which item you're looking at, with key figures and buttons."
order: 5
keywords:
  - 'band'
  - 'pane header'
  - 'strip'
  - 'toolbar'
api:
  - 'NasIdentityBand'
slots:
  - name: '[band-name]'
    desc: 'The name of the item, with badges if you need them.'
  - name: '[band-figures]'
    desc: 'Key figures after the name.'
  - name: '[band-actions]'
    desc: 'Buttons at the end.'
testIds:
  - name: '{id}'
    desc: 'The bar.'
kind: 'part'
since: '0.1.0'
card:
  example: 'identity-band-order'
  scale: 0.8
---

> [!NOTE]
> Fill it with your own content using three slots: `[band-name]`, `[band-figures]` and `[band-actions]`.

## Order

```example
identity-band-order
```

## Accessibility

It's a `<header>`. Keep it inside `<main>`, or screen readers treat it as the header of the whole page.

---
title: 'Pagination'
description: 'Page buttons for moving through a long list.'
order: 3
keywords:
  - 'pager'
  - 'pages'
  - 'paging'
  - 'next page'
api:
  - 'NasPagination'
parts:
  - name: 'pagination'
    desc: 'The page buttons.'
  - name: 'pagination-gap'
    desc: 'The dots between page numbers.'
  - name: 'pagination-phone'
    desc: 'The "3 of 12" text on phones.'
testIds:
  - name: '{id}'
    desc: 'The page buttons.'
  - name: '{id}-first'
    desc: 'The first page.'
  - name: '{id}-previous'
    desc: 'The previous page.'
  - name: '{id}-next'
    desc: 'The next page.'
  - name: '{id}-last'
    desc: 'The last page.'
  - name: '{id}-page-{n}'
    desc: 'A page number.'
kind: 'part'
since: '0.1.0'
card:
  example: 'pagination-middle-page'
  scale: 0.72
---

## First page

First and Previous are disabled, because there are no earlier pages.

```example
pagination-first-page
```

## Middle page

Three dots stand for pages that are left out.

```example
pagination-middle-page
```

## Keyboard

Tab moves between the buttons. Enter or Space goes to the page.

## Accessibility

It's a `<nav>` named "Pages". If you have more than one on a page, give each a `label`, such as "Pages of orders".

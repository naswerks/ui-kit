---
title: 'Table scrolling'
description: 'A sticky header, infinite scroll and virtual scrolling for long tables.'
order: 4
keywords:
  - 'sticky header'
  - 'scroll'
  - 'fixed header'
  - 'infinite scroll'
  - 'load more'
  - 'append'
  - 'table'
  - 'data table'
  - 'virtual scroll'
  - 'virtual rows'
  - 'long list'
  - 'windowing'
  - 'scroll area'
api:
  - 'NasTableScroll'
  - 'NasStickyHeader'
  - 'NasInfiniteScroll'
  - 'NasVirtualRows'
slots:
  - name: '*'
    desc: 'Virtual rows: your `@for` over the visible rows.'
parts:
  - name: 'table-scroll'
    desc: 'The scroll area.'
  - name: 'sticky-header'
    desc: 'The header.'
  - name: 'virtual-rows'
    desc: 'The rows.'
  - name: 'virtual-spacer'
    desc: "The space for rows that aren't drawn."
kind: 'part'
since: '0.3.0'
card:
  example: 'table-scroll-sticky'
  scale: 0.7
---

## Scroll area

A scrolling area for a table, with a header that stays in view.

Add `nasTableScroll` to the element around the table, and `nasStickyHeader` to its `<thead>`. The area fills the rest of the window and
remembers where the user scrolled to.

```example
table-scroll-sticky
```

If the parent element already sets the height, such as in a flex column, set `[nasTableScrollFill]="false"`.

## Infinite scroll

Loads more rows when the user gets near the end of the table.

Add `nasInfiniteScroll` to a table whose source uses `append` mode. Use `nasInfiniteScrollMargin` to start loading earlier. If a page fails to
load, it waits until the user clicks Retry.

```example
infinite-scroll-append
```

## Virtual rows

Only draws the rows on screen, so tables with thousands of rows stay fast.

Write `<tbody [nasVirtualRows]="source" #shown="nasVirtualRows">` and loop over `shown.rows()`. Add `[nasTableRow]` to each row, so its height can
be measured. Rows can have different heights.

This table has 5,000 rows.

```example
virtual-rows-thousands
```

A row that has focus stays in the page, so users can scroll away while they edit and come back. When you print, every row is included.

This works with [trees](table-rows.md#groups-and-trees), but not with grouped rows.

## Keyboard

If nothing in the table can get focus, add `tabindex="0"` to the scroll area, so the arrow keys can scroll it.

## Accessibility

**Scroll area.** If you add a `tabindex`, also add an `aria-label` that says what the table is.

**Infinite scroll.** Screen readers hear the size of the whole list, not only the rows that are loaded.

**Virtual rows.** Screen readers hear the size of the whole list and the position of each row.

---
title: 'Table scrolling'
description: 'A sticky header, infinite scroll, and virtual rows and columns for long and wide tables.'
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
  - 'virtual columns'
  - 'wide table'
  - 'column virtualization'
  - 'million rows'
api:
  - 'NasTableScroll'
  - 'NasStickyHeader'
  - 'NasInfiniteScroll'
  - 'NasVirtualRows'
  - 'NasVirtualList'
  - 'NasVirtualWindow'
  - 'NasVirtualColumns'
  - 'NasVirtualColumn'
  - 'NasColumnGap'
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
  - name: 'virtual-placeholder'
    desc: "A row that isn't loaded yet."
  - name: 'column-gap'
    desc: "The space for columns that aren't drawn."
kind: 'part'
since: '0.3.0'
changed: '0.12.0'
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

It works with [trees](table-rows.md#groups-and-trees) and with [grouped rows](table-rows.md#groups). For groups, bind what `groupRows`
returns: the headings scroll with the rows.

```example
virtual-rows-groups
```

With a source in [`blocks` mode](table.md#scroll-anywhere), a row that isn't loaded yet is drawn as a placeholder row.

A list can be taller than a browser can draw, which is about 33 million pixels. Virtual rows then draw it at a height the browser can,
so the scrollbar still goes from the first row to the last.

## Virtual columns

Only draws the columns on screen, so tables with dozens or thousands of columns stay fast.

Add `[nasVirtualColumns]="columns"` to the table, and loop over `cols.columns()` (`#cols="nasVirtualColumns"`) in the header row and in
every row. Put a `nasColumnGap` cell before the loop and one after it, and add `[nasVirtualColumn]` to each cell of the loop. Each column
needs a `key` and a `width` in pixels, which [`columnsOf`](table-columns.md#columnsof) gives you.

This table has 200 columns.

```example
virtual-columns-wide
```

Cells before the first gap and after the second are always drawn, such as a [pinned column](table-columns.md#column-pin) or a checkbox.
Give each of their header cells a width, such as `w-40`. A column that has focus stays in the page, and when you print, every column is
included. Use `nasVirtualColumnsOverscan` to draw columns further past the screen, in pixels.

To see how fast long and wide tables are, and to try them, see [Table performance](../../guide/usage/table-performance.md).

## Keyboard

If nothing in the table can get focus, add `tabindex="0"` to the scroll area, so the arrow keys can scroll it.

## Accessibility

**Scroll area.** If you add a `tabindex`, also add an `aria-label` that says what the table is.

**Infinite scroll.** Screen readers hear the size of the whole list, not only the rows that are loaded.

**Virtual rows.** Screen readers hear the size of the whole list and the position of each row.

**Virtual columns.** Screen readers hear how many columns the table has and the position of each cell. The gap cells are hidden from them.

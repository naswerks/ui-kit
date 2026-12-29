---
title: 'Table columns'
description: 'Sorting, filters, and pinned, resizable and generated columns.'
order: 2
keywords:
  - 'sort'
  - 'aria-sort'
  - 'multi-column sort'
  - 'filter'
  - 'chips'
  - 'search'
  - 'facets'
  - 'pinned column'
  - 'frozen column'
  - 'sticky column'
  - 'wide table'
  - 'table'
  - 'resize'
  - 'column width'
  - 'grid'
  - 'dynamic columns'
  - 'columns'
  - 'column sort'
  - 'filters'
  - 'column pin'
  - 'column resize'
  - 'columnsof'
api:
  - 'NasColumnSort'
  - 'NasColumnFilter'
  - 'NasFilterChips'
  - 'setColumnFilter'
  - 'matchColumnFilters'
  - 'NasColumnFilters'
  - 'NasColumnPin'
  - 'NasColumnResize'
  - 'columnsOf'
  - 'NasColumn'
  - 'NasColumnsOptions'
slots:
  - name: '*'
    desc: 'Column sort: the label of the column.'
parts:
  - name: 'column-sort'
    desc: 'The header cell.'
  - name: 'column-sort-button'
    desc: 'The button with the label.'
  - name: 'column-sort-arrow'
    desc: 'The arrow that shows the direction.'
  - name: 'column-sort-place'
    desc: 'The sort order, when several columns are sorted.'
  - name: 'column-filter'
    desc: 'The filter of a column.'
  - name: 'filter-chips'
    desc: 'The active filters.'
  - name: 'filter-chips-list'
    desc: 'The list of chips.'
  - name: 'filter-chip'
    desc: 'An active filter.'
  - name: 'filter-chip-remove'
    desc: 'The button that removes a filter.'
  - name: 'filter-chips-clear'
    desc: 'The Clear all button.'
  - name: 'column-resize-handle'
    desc: 'The handle, to drag or to click.'
  - name: 'column-resize-moves'
    desc: 'The menu that the handle opens.'
testIds:
  - name: '{id}-remove-{key}'
    desc: 'Filters: the button that removes a filter.'
  - name: '{id}-clear'
    desc: 'Filters: the Clear all button.'
kind: 'part'
since: '0.3.0'
changed: '0.12.0'
card:
  example: 'column-sort-names'
  scale: 0.65
---

## Column sort

Makes a column header sort the table when clicked.

Write `<th nasColumnSort="name">Name</th>`. Your `load` function gets the sort with its next request.

Click a header to sort up, again to sort down, and a third time to clear it. Hold Shift to sort by more than one column.

```example
column-sort-names
```

## Filters

Filters in the table header, with a chip for each active filter.

Add `nasColumnFilter="shelf"` to an `<input>` or `<select>` in the header. The table reloads when the user stops typing. Add
`nas-filter-chips` to show the active filters. For your own control, call `setColumnFilter`.

When a user clears a filter, its key is gone from `filter`, so read it as `filter.name ?? ''` in your `load` function.

A filter's value can also be a list. Call `setColumnFilter` with the list from a [multi-select](../forms/multi-select.md), and your `load`
function gets that list. Its chip shows the values joined.

```example
filter-chips-columns
```

If your rows are in an array, `matchColumnFilters` filters them by the header filters. Text matches the rows that contain it, and a list
matches the rows with one of its values:

```ts
import { matchColumnFilters, type NasColumnFilters } from '@naswerks/ui-kit/table/filters';
import { localRows, tableSource } from '@naswerks/ui-kit/table/source';

interface Book {
  readonly id: string;
  readonly title: string;
  readonly shelf: string;
}

const BOOKS: readonly Book[] = [
  { id: 'b1', title: 'Tides', shelf: 'North' },
  { id: 'b2', title: 'Harbors', shelf: 'East' },
];

export const books = tableSource<Book, string, NasColumnFilters>({
  key: (row) => row.id,
  filter: {},
  load: localRows(BOOKS, { filter: matchColumnFilters() }),
});
```

## Column pin

Keeps columns in place while the rest of the table scrolls sideways.

Add `nasColumnPin` to every cell in the column, including the header. You can pin the first five columns.

Scroll sideways to see the first two columns stay in place.

```example
column-pin-wide
```

## Column resize

Lets users drag a column to change its width.

Add `nasColumnResize` to a header cell. Use `nasColumnResizeMin` and `nasColumnResizeMax` to limit the width, and `resized` to save it.

Drag the edge of the Title column. Or click the edge, without dragging: a menu makes the column narrower or wider one step at a time.

```example
column-resize-widths
```

## columnsOf

Creates table columns from your data, for tables where you don't know the columns in advance.

`columnsOf(rows, options)` returns a column for each key in your data, with a width that fits its content. Loop over them with `@for` to write
the header and the cells.

This table has 52 columns that all come from the data. The first one is [pinned](#column-pin).

```example
columns-readings
```

## Keyboard

**Column sort.** Tab moves to each header. Enter or Space sorts by it, and with Shift it's added to the current sort.

**Filters.** Tab moves through the filters, then the chips. Enter or Space removes a filter.

**Column resize.** Tab moves to the handle. The arrow keys change the width.

## Accessibility

**Column sort.** It sets `aria-sort` on the header, and screen readers hear the direction.

**Filters.** Give each filter an `aria-label`, such as "Shelf is".

**Column pin.** Pinning only changes how the table looks. Screen readers read the columns in the same order.

**Column resize.** The handle is named after its column, and screen readers hear the width. Users can resize a column by dragging, by
clicking the handle and with the keyboard.

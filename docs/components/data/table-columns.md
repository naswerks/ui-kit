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
  - 'pin right'
  - 'column resize'
  - 'auto size'
  - 'fit to content'
  - 'filter range'
  - 'date range'
  - 'number range'
  - 'columnsof'
api:
  - 'NasColumnSort'
  - 'NasColumnFilter'
  - 'NasFilterChips'
  - 'setColumnFilter'
  - 'matchColumnFilters'
  - 'NasColumnFilters'
  - 'NasFilterRange'
  - 'NasFilterBound'
  - 'NasMatchColumnFiltersOptions'
  - 'NasColumnPin'
  - 'NasColumnPinEdge'
  - 'NasColumnResize'
  - 'columnFitWidth'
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
  - name: 'column-fit'
    desc: 'Column resize: a hidden copy of one column, in the page only while the column is measured.'
testIds:
  - name: '{id}-remove-{key}'
    desc: 'Filters: the button that removes a filter.'
  - name: '{id}-clear'
    desc: 'Filters: the Clear all button.'
kind: 'part'
since: '0.3.0'
changed: '0.14.0'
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

### A range

A filter's value can be a range, such as amounts from 50 to 200 or orders due from a date. Add `nasColumnFilterBound="from"` to one
control and `nasColumnFilterBound="to"` to another, both with the same `nasColumnFilter`. Use one of them alone for a range that is open
at the other end.

```example
filter-chips-range
```

The filter is then `{ from, to }`. A number input writes a number. Any other control writes its text. A date input's text is the
date with the year first, which sorts the way dates do. Your `load` function gets the range as it is, and [`offsetRows` and
`cursorRows`](table.md#from-a-graphql-server) send it as `gte` and `lte`.

### Rows in an array

If your rows are in an array, `matchColumnFilters` filters them by the header filters. Text matches the rows that contain it, a list
matches the rows with one of its values, and a range matches the rows from `from` up to `to`:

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

To match a column your own way, pass a rule for it in `columns`. It gets the row's value and the column's filter, and the other columns
keep the kit's rules. `value` says how a row's value is read, for a column that isn't a property of the row:

<!-- code
interface Book {
  readonly title: string;
  readonly author: { readonly name: string };
}
-->

```ts
import { matchColumnFilters } from '@naswerks/ui-kit/table/filters';

export const matches = matchColumnFilters<Book>({
  columns: { title: (value, filter) => String(value).startsWith(String(filter)) },
  value: (book, key) => (key === 'author' ? book.author.name : book[key as keyof Book]),
});
```

## Column pin

Keeps columns in place while the rest of the table scrolls sideways.

Add `nasColumnPin` to every cell in the column, including the header. You can pin the first five columns.

Scroll sideways to see the first two columns stay in place.

```example
column-pin-wide
```

### At the end

`nasColumnPin="end"` keeps a column at the end edge, such as a total or a row's buttons. You can pin the last five columns.

```example
column-pin-ends
```

To let users pin and unpin a column, bind the edge: `[nasColumnPin]="edge"` takes `'start'`, `'end'`, or `null` for a column that
isn't pinned. Pinned columns belong next to the edge they're pinned to.

## Column resize

Lets users drag a column to change its width.

Add `nasColumnResize` to a header cell. Use `nasColumnResizeMin` and `nasColumnResizeMax` to limit the width, and `resized` to save it.

Drag the edge of the Title column. Or click the edge, without dragging: a menu makes the column narrower or wider one step at a time.

```example
column-resize-widths
```

### Fit to content

Every resizable column can take the width of its content: its header and the rows on screen. Users double-click the column's edge, or
click it and pick Fit to content. From your own code, call `fit()` on the directive.

Add `nasColumnResizeFit` to a column to fit it once, when its rows first draw. A column you give a width in its `style` keeps that
width.

```example
column-resize-fit
```

To fit every resizable column of your app this way, set it once. A column with `[nasColumnResizeFit]="false"` keeps its own width:

```ts
import { provideUiKit } from '@naswerks/ui-kit';

export const appConfig = { providers: [provideUiKit({ behavior: { fitColumns: true } })] };
```

`columnFitWidth(headerCell)` returns that width in pixels without changing anything, for a table whose widths you set yourself.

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

**Column resize.** Tab moves to the handle. The arrow keys change the width. Enter or Space opens the menu, with Fit to content first.

## Accessibility

**Column sort.** It sets `aria-sort` on the header, and screen readers hear the direction.

**Filters.** Give each filter an `aria-label`, such as "Shelf is".

**Column pin.** Pinning only changes how the table looks. Screen readers read the columns in the same order.

**Column resize.** The handle is named after its column, and screen readers hear the width. Users can resize a column by dragging, by
clicking the handle and with the keyboard. Fit to content is in the handle's menu, so it doesn't need a double-click.

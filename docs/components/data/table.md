---
title: 'Table'
description: 'Connects your own HTML table to your data, with loading, error and empty states.'
order: 1
keywords:
  - 'table'
  - 'grid'
  - 'data table'
  - 'aria-rowcount'
  - 'print'
  - 'data source'
  - 'infinite scroll'
  - 'paging'
  - 'pagination'
  - 'page size'
  - 'loading'
  - 'skeleton'
  - 'empty'
  - 'error'
  - 'retry'
  - 'denied'
  - 'nas-table-state'
  - 'tablesource'
  - 'table state'
api:
  - 'NasTable'
  - 'tableSource'
  - 'localRows'
  - 'NasTableSource'
  - 'NasTableOptions'
  - 'NasTableRequest'
  - 'NasTableAnswer'
  - 'NasTableSortKey'
  - 'NasTableMode'
  - 'NasTableStateArm'
  - 'NasTableTailArm'
  - 'NasTableSelection'
  - 'NasTableTargets'
  - 'NasTableState'
slots:
  - name: '[state-empty]'
    desc: 'Table state: your own content for the empty state.'
parts:
  - name: 'table'
    desc: 'The table.'
  - name: 'table-state'
    desc: 'The messages.'
  - name: 'table-placeholder'
    desc: 'A loading placeholder.'
  - name: 'table-empty'
    desc: 'The empty message.'
  - name: 'table-error'
    desc: 'The error message.'
  - name: 'table-denied'
    desc: 'The no-access message.'
  - name: 'table-more-loading'
    desc: 'The loading message for the next page.'
  - name: 'table-more-error'
    desc: 'The error message for the next page.'
  - name: 'table-kept-error'
    desc: 'The error message shown while the old rows stay on screen.'
testIds:
  - name: '{id}-error'
    desc: 'Table state: the error message. Its Retry button is `{id}-error-retry`.'
  - name: '{id}-more'
    desc: 'Table state: the error message for the next page. Its Retry button is `{id}-more-retry`.'
  - name: '{id}-kept'
    desc: 'Table state: the error message shown with the old rows. Its Retry button is `{id}-kept-retry`.'
classnames:
  component:
    - class: 'table'
      desc: 'A table with a clearer header.'
kind: 'part'
since: '0.3.0'
changed: '0.8.0'
card:
  example: 'table-plain'
  scale: 0.65
---

## Usage

Write `<table [nasTable]="source">` around your own rows. Features such as sorting and selection then use that source. See
[Tables](../../guide/usage/tables.md) for a full example.

```example
table-plain
```

## tableSource

Loads the rows of a table and keeps track of paging, sorting, filters and selection.

Give it a `key` for each row and a `load` function. `load` gets the start, count, sort, filter and an abort signal, and returns the rows and the
total. Return `{ denied: true }` if the user has no access, and `null` as the total if you don't know it.

```ts
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { tableSource } from '@naswerks/ui-kit/table/source';
import { firstValueFrom, fromEvent, takeUntil } from 'rxjs';

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
}

@Injectable({ providedIn: 'root' })
export class People {
  private readonly http = inject(HttpClient);

  readonly list = tableSource<Person, string, { name: string }>({
    key: (row) => row.id,
    pageSize: 25,
    maxCount: 100,
    mode: 'append',
    filter: { name: '' },
    load: ({ start, count, sort, filter, signal }) => {
      const order = sort.map(({ key, dir }) => `${key} ${dir}`).join(',');
      return this.read<{ rows: Person[]; total: number }>('/api/people', signal, { start, count, order, name: filter.name });
    },
    loadRow: (id, signal) => this.read<Person>(`/api/people/${id}`, signal),
  });

  /** Reads one address, and gives the request up when the list no longer wants its answer. */
  private read<T>(url: string, signal: AbortSignal, params: Record<string, string | number> = {}): Promise<T> {
    return firstValueFrom(this.http.get<T>(url, { params }).pipe(takeUntil(fromEvent(signal, 'abort'))));
  }
}
```

### From an array

`localRows` returns a `load` function for rows that are already in an array. It sorts, filters and pages them, so sorting, filters and
pagination work without a server.

Click a header to sort, and use the page buttons to see the other rows.

```example
table-local
```

Pass the array, or a signal or function that returns it. The rows are read on every request, so call `refresh()` after they change. A column
sorts by the property of the row that has the same name as its sort key. Numbers and dates sort by value, text sorts in the order of the
user's language, and rows without a value come last.

To filter the rows, pass a `filter` function. It gets a row and the filter of the source, and returns whether the row matches:

```ts
import { localRows, tableSource } from '@naswerks/ui-kit/table/source';

interface Person {
  readonly id: string;
  readonly name: string;
}

const PEOPLE: readonly Person[] = [
  { id: 'p1', name: 'Ada Park' },
  { id: 'p2', name: 'Ben Ortiz' },
];

export const people = tableSource<Person, string, string>({
  key: (row) => row.id,
  filter: '',
  load: localRows(PEOPLE, {
    filter: (row, text: string) => row.name.toLowerCase().includes(text.toLowerCase()),
  }),
});

void people.setFilter('ada'); // shows Ada Park
```

### What you can read

Everything is a signal, except `expansion`:

| Signal                       | What it is                                                                   |
| ---------------------------- | ---------------------------------------------------------------------------- |
| `rows`                       | The rows of the current page, or every loaded row in `append` mode.          |
| `state`                      | `loading`, `ready`, `empty`, `error` or `denied`.                            |
| `total`                      | The number of rows in the whole list.                                        |
| `page`, `pages`, `pageSize`  | The current page, the number of pages and the page size.                     |
| `start`                      | The position of the first row on screen, counted from 0.                     |
| `sort`, `filter`             | The current sort and filter.                                                 |
| `selection`, `selectedCount` | The selected rows.                                                           |
| `refreshing`                 | Whether the rows are being loaded again.                                     |
| `failed`, `error`            | Whether something couldn't be loaded, and the error.                         |
| `tail`                       | The state of the next page in `append` mode.                                 |
| `expansion`                  | The rows that are open: `expansion.open()`, or `expansion.has(key)` for one. |

### Pages

`setPage(page)` shows a page, starting at 1. `setPageSize(size)` changes the page size and keeps the first row on screen. A page can't be larger
than `maxCount`. In `append` mode, `setPage` loads the list again from the start.

<!-- code
import { inject } from '@angular/core';
import { tableSource } from '@naswerks/ui-kit/table/source';

class People {
  readonly list = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
}
-->

```ts
const list = inject(People).list;

list.setPage(3); // rows 51 to 75, at 25 a page
list.setPageSize(100); // rows 1 to 100: the page that holds row 51
list.start(); // 0, once they land
```

To load more rows as the user scrolls instead, set `mode` to `append` and add [infinite scroll](table-scrolling.md#infinite-scroll).

### Refresh and save

| Method            | What it does                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| `refresh()`       | Loads the rows again. The old ones stay on screen until the new ones arrive.                                      |
| `refreshRow(key)` | Loads one row again, using `loadRow`.                                                                             |
| `setRow(row)`     | Updates a row that's already in the list, such as with the result of a save.                                      |
| `removeRow(key)`  | Takes a row out of the list, after your server has deleted it.                                                    |
| `saving(work)`    | Runs a save and makes sure a slower request can't bring the old value back.                                       |
| `pause()`         | Holds refreshes while the user is editing. Call `resume()` once for every `pause()`.                              |
| `retry()`         | Loads whatever failed again.                                                                                      |
| `reset()`         | Clears everything. Call it when the user signs out. A table that is still on screen doesn't load again by itself. |

<!-- code
import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { tableSource } from '@naswerks/ui-kit/table/source';
import { firstValueFrom } from 'rxjs';

interface Person {
  readonly id: string;
}
class People {
  readonly list = tableSource<Person>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
}
const http = inject(HttpClient);
declare const row: Person;
-->

```ts
const list = inject(People).list;

list.refresh(); // a push from your server: the rows on screen stay until the new ones land
list.pause(); // a person starts editing a row: every refresh waits
const saved = await list.saving(() => firstValueFrom(http.put<Person>(`/api/people/${row.id}`, row)));
list.setRow(saved); // the answer, applied in place
list.resume(); // the held refresh runs once
```

To show a new row, call `refresh()`.

You don't have to worry about slow requests. A new sort or filter cancels the old ones, and late results are ignored. A refresh waits for the
load that is running, then runs once.

### Errors

If a page or refresh fails, the rows on screen stay there and `failed()` is true. If the first load fails, or a new sort or filter, the list is
empty and shows an error. Set `keepRowsOnError` to keep the old rows in that case too.

### Selection

| Method             | What it does                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------- |
| `select(key)`      | Selects a row, or clears it if it's already selected. Pass `true` or `false` to choose.  |
| `selectLoaded(on)` | Selects or clears every loaded row.                                                      |
| `selectMatching()` | Selects every row on the server that matches the filter.                                 |
| `clearSelection()` | Clears the selection.                                                                    |
| `targetsOf(key)`   | Returns the rows an action is for: the selection if this row is in it, or only this row. |

Use `locked` to stop some rows from being selected and give the reason.

<!-- code
import { inject } from '@angular/core';
import { tableSource } from '@naswerks/ui-kit/table/source';

class People {
  readonly list = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
}
-->

```ts
const list = inject(People).list;

list.select('p-42'); // one row
list.selectMatching(); // every row your server holds under the filter
const { keys, matching, except } = list.targetsOf('p-42'); // what a row's menu acts on: the selection, or the row alone
list.clearSelection();
```

After `selectMatching()`, `keys` is empty and `matching` is `true`. Send your server the current `filter()` and `except`, which lists the rows
the user cleared and the locked rows that are loaded. **Your server must check every row it changes**, because the browser doesn't know about
locked rows that haven't been loaded.

### Trees

`loadChildren(parentKey)` calls `load` with that `parentKey`, and `childrenOf(parentKey)` returns the rows. Use
[`treeRows`](table-rows.md#groups-and-trees) to show them.

<!-- code
import { inject } from '@angular/core';
import { tableSource } from '@naswerks/ui-kit/table/source';

class Folders {
  readonly list = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
}
-->

```ts
const list = inject(Folders).list;

await list.loadChildren('f-1'); // asks your load with parentKey: 'f-1'
list.childrenStateOf('f-1'); // 'ready', or how else they stand
list.childrenOf('f-1'); // the children, or null when there are none to show
```

## Table state

Shows loading, empty, error and no-access messages inside a table.

Add `<tbody nasTableState></tbody>` after the body with your rows. Set `empty` to change the text for an empty table, or put your own content
in `state-empty`.

A test can wait on what the table writes. While it loads or refreshes, the `<table>` has `aria-busy="true"`. The state's `<tbody>` has
`data-state`: `loading`, `empty`, `error` or `denied`, and none once the rows show. [Testing](../../guide/usage/testing.md#wait-for-data)
has an example.

Choose what the next request returns. If you choose `rows` and then `failed`, the rows stay on screen with an error below them.

```example
table-state-kinds
```

## Table class

A native `<table>` with daisyUI's `table` class.

```example
class-table-header
```

[daisyUI's table](https://daisyui.com/components/table/) lists every size and modifier. With `refinements.css`, the header stands out more,
and a column with only a checkbox or an icon button stays narrow. To add sorting, selection or paging, see
[Tables](../../guide/usage/tables.md).

## Keyboard

Tab moves to Retry, and Enter or Space tries again.

## Accessibility

**Table.** It's a normal `<table>`, so screen readers read it as one. They also hear when it's loading. With
virtual rows or infinite scroll, they hear how many rows there are in total.

**Table state.** Screen readers hear when the table is loading, and errors are read right away.

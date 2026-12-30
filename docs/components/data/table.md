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
  - 'graphql'
  - 'hotchocolate'
  - 'cursor'
  - 'skip take'
  - 'scroll anywhere'
  - 'saved view'
  - 'saved filter'
  - 'table state'
  - 'column state'
  - 'hidden columns'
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
  - 'NasTableQuestion'
  - 'NasTableList'
  - 'tableView'
  - 'NasTableView'
  - 'NasTableViewValue'
  - 'NasTableViewOptions'
  - 'NasTableQuestions'
  - 'NasColumnView'
  - 'offsetRows'
  - 'cursorRows'
  - 'NasOffsetRowsOptions'
  - 'NasOffsetVariables'
  - 'NasOffsetPage'
  - 'NasCursorRowsOptions'
  - 'NasCursorVariables'
  - 'NasCursorPage'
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
changed: '0.14.0'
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

### From a GraphQL server

`offsetRows` and `cursorRows` return a `load` function for a GraphQL field. They write the variables and read the answer. You run the
query with your own client. Import them from `@naswerks/ui-kit/table/graphql`.

Use `offsetRows` for a field paged with `skip` and `take`:

```ts
import { Injectable } from '@angular/core';
import { offsetRows } from '@naswerks/ui-kit/table/graphql';
import { tableSource } from '@naswerks/ui-kit/table/source';

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
}

const PEOPLE = `
  query People($skip: Int, $take: Int, $where: PersonFilterInput, $order: [PersonSortInput!]) {
    people(skip: $skip, take: $take, where: $where, order: $order) {
      items { id name team }
      totalCount
    }
  }
`;

@Injectable({ providedIn: 'root' })
export class People {
  readonly list = tableSource<Person, string, { name?: string }>({
    key: (row) => row.id,
    pageSize: 100,
    filter: {},
    load: offsetRows<Person>({
      run: async (variables, signal) => {
        const response = await fetch('/graphql', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ query: PEOPLE, variables }),
          signal,
        });
        const answer = (await response.json()) as { data?: { people: { items: Person[]; totalCount: number } } };
        return answer.data?.people;
      },
    }),
  });
}
```

`run` gets `{ skip, take, where, order }` and the abort signal, and returns the field: its rows in `items` and its total in `totalCount`.
If it returns `null` or `undefined`, the request fails, so a field your server left empty beside an error shows as an error and not as
an empty list.

Use `cursorRows` for a connection, paged with `first` and `after`. Set `mode` to `append`, because a cursor can only read the page after
the last one:

<!-- code
import { cursorRows, type NasCursorPage } from '@naswerks/ui-kit/table/graphql';
import { tableSource } from '@naswerks/ui-kit/table/source';

interface Person {
  readonly id: string;
  readonly name: string;
}
declare function query(variables: object, signal: AbortSignal): Promise<{ people: NasCursorPage<Person> }>;
-->

```ts
const list = tableSource<Person>({
  key: (row) => row.id,
  mode: 'append',
  load: cursorRows<Person>({
    run: async (variables, signal) => (await query(variables, signal)).people,
  }),
});
```

`run` gets `{ first, after, where, order }`. In your query, select `nodes` or `edges { node cursor }`, and `pageInfo { endCursor hasNextPage }`.
Add `totalCount` if your server has it.

Both send the sort and the filter the way a HotChocolate server reads them:

| The source has                             | The variable                                 |
| ------------------------------------------ | -------------------------------------------- |
| A sort by name, then by team descending    | `order: [{ name: 'ASC' }, { team: 'DESC' }]` |
| No sort                                    | `order: null`                                |
| A column filter with text                  | `where: { name: { contains: 'ada' } }`       |
| A column filter with a list                | `where: { team: { in: ['North', 'East'] } }` |
| A column filter with a number or a boolean | `where: { age: { eq: 30 } }`                 |
| Several column filters                     | `where: { and: [ … ] }`                      |
| No filter, or a filter of another shape    | `where: null`                                |

Pass `where` or `order` to write them yourself, such as for a search text:

<!-- code
import { offsetRows, type NasOffsetPage } from '@naswerks/ui-kit/table/graphql';

interface Person {
  readonly id: string;
}
declare function run(variables: object, signal: AbortSignal): Promise<NasOffsetPage<Person>>;
-->

```ts
const load = offsetRows<Person, string>({
  run,
  where: (text) => (text ? { or: [{ name: { contains: text } }, { team: { contains: text } }] } : null),
});
```

### What you can read

Everything is a signal, except `expansion`:

| Signal                       | What it is                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------- |
| `rows`                       | The rows of the current page, or every loaded row in `append` or `blocks` mode. |
| `state`                      | `loading`, `ready`, `empty`, `error` or `denied`.                               |
| `total`                      | The number of rows in the whole list.                                           |
| `page`, `pages`, `pageSize`  | The current page, the number of pages and the page size.                        |
| `question`                   | The sort, the filter and the page size together.                                |
| `start`                      | The position of the first row on screen, counted from 0.                        |
| `sort`, `filter`             | The current sort and filter.                                                    |
| `selection`, `selectedCount` | The selected rows.                                                              |
| `refreshing`                 | Whether the rows are being loaded again.                                        |
| `failed`, `error`            | Whether something couldn't be loaded, and the error.                            |
| `tail`                       | The state of the next page in `append` mode.                                    |
| `expansion`                  | The rows that are open: `expansion.open()`, or `expansion.has(key)` for one.    |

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

### Scroll anywhere

In `blocks` mode the table is as long as the whole list from the first answer, and rows load as they come on screen. The user can drag
the scrollbar anywhere. Use it with [virtual rows](table-scrolling.md#virtual-rows).

```example
table-blocks
```

Your `load` function gets a `start` anywhere in the list, so your server must page by position, as `skip` and `take` do. Rows that
aren't loaded yet show as placeholder rows. While the user drags the scrollbar, the table waits until they stop before it loads:
`loadDelay` sets how long, in milliseconds. `maxBlocks` limits how many pages of rows stay in memory.

### Saved views

`tableView(source)` is a table's whole view as one value: the sort, filter and page size, and the widths, pins, order and hidden columns
a user set. `value()` is the value to save, and `set()` brings one back and loads the list once.

```example
table-view-saved
```

Bind your columns to the view, and tell it what the user did:

| Read                                  | Tell                                    |
| ------------------------------------- | --------------------------------------- |
| `widthOf(key, otherwise)`             | `setWidth(key, width)`                  |
| `isHidden(key)`                       | `setHidden(key, hidden)`                |
| `pinOf(key, otherwise)`               | `setPin(key, 'start' \| 'end' \| null)` |
| `shown(columns)`, the columns to draw | `setOrder(keys)`                        |
| `changed()`, for a Reset button       | `reset()`                               |

The view holds a column only once a user changed it, so `otherwise` is what your page draws by itself, and a saved view still applies
after you add a column. It keeps nothing in a store of its own: save the value wherever your app keeps things. With `storageKey` the
browser remembers it, and brings it back before the table first loads:

<!-- code
import { tableSource } from '@naswerks/ui-kit/table/source';

const people = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
-->

```ts
import { tableView } from '@naswerks/ui-kit/table/source';

export class PeoplePage {
  protected readonly view = tableView(people, { storageKey: 'people-view' });
}
```

<!-- code
import { NasTableView } from '@naswerks/ui-kit/table/source';

  protected readonly view!: NasTableView;
-->

```html
<th
  nasColumnResize
  [nasColumnPin]="view.pinOf('name', 'start')"
  [style.width.px]="view.widthOf('name', 240)"
  (resized)="view.setWidth('name', $event)"
>
  Name
</th>
```

`set()` leaves alone whatever the value does not hold, so `set({ columns })` changes the columns and nothing else. Written as JSON, a
filter that is `undefined` is not in the value. Make your empty filter `null` or `{}` if a saved view should clear the filter.

Without the columns, `question()` returns the sort, the filter and the page size as one object. Save it, and pass it to
`setQuestion()` to load the list with all three in one request:

<!-- code
import { inject } from '@angular/core';
import { tableSource } from '@naswerks/ui-kit/table/source';

class People {
  readonly list = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
}
-->

```ts
const list = inject(People).list;

localStorage.setItem('people-view', JSON.stringify(list.question())); // { sort, filter, pageSize }

const saved = localStorage.getItem('people-view');
if (saved) void list.setQuestion(JSON.parse(saved));
```

A store can hold either the same way. See [Keep the view in your store](../../guide/usage/tables.md#keep-the-view-in-your-store).

### Refresh and save

| Method            | What it does                                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------------------------------- |
| `refresh()`       | Loads the rows again. The old ones stay on screen until the new ones arrive.                                      |
| `refreshRow(key)` | Loads one row again, using `loadRow`.                                                                             |
| `setRow(row)`     | Updates a row that's already in the list, such as with the result of a save.                                      |
| `setRows(rows)`   | Updates several rows that are already in the list.                                                                |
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

A row's children all load when it opens. For a row with many, set `childPageSize` on the source: its children then load that many at
a time. `childrenTailOf(key)` is `'idle'` while the server holds more, `loadMoreChildren(key)` loads the next ones, and
`childrenTotalOf(key)` is the number your server gave. See [groups from a server](table-rows.md#groups-from-a-server).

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

---
title: 'Tables'
description: 'Build a table with sorting, filters, selection and paging from your own markup.'
order: 2
keywords:
  - 'table'
  - 'data table'
  - 'data grid'
  - 'csv'
  - 'export'
  - 'print'
  - 'page size'
  - 'hide columns'
  - 'cell editing'
  - 'drag rows'
  - 'move rows'
  - 'column menu'
  - 'grouped headers'
  - 'graphql'
  - 'ngxs'
  - 'store'
  - 'saved filter'
---

You write a normal HTML `<table>` and add the features you need as directives. There's no column configuration to learn, and you only load
the features you use.

## Load your data

[`tableSource`](../../components/data/table.md#tablesource) loads the rows and keeps track of sorting, filters, selection and paging. Give it a
key for each row and a `load` function.

If the rows are already in an array, [`localRows`](../../components/data/table.md#from-an-array) is the `load` function. It sorts, filters and
pages the array:

```ts
import { localRows, tableSource } from '@naswerks/ui-kit/table/source';

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
}

const PEOPLE: readonly Person[] = [
  { id: 'p1', name: 'Ada Park', team: 'North' },
  { id: 'p2', name: 'Ben Ortiz', team: 'South' },
  { id: 'p3', name: 'Cleo Varga', team: 'North' },
];

export const people = tableSource<Person>({
  key: (row) => row.id,
  pageSize: 25,
  load: localRows(PEOPLE),
});
```

If the rows are on your server, write `load` yourself. It calls your API with the start, count, sort and filter:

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

Keep the source in a service. The rows, selection and scroll position are then still there when the user comes back to the page. Call `reset()`
when they sign out, so the next user doesn't see the same rows.

If your server is GraphQL, [`offsetRows` and `cursorRows`](../../components/data/table.md#from-a-graphql-server) write the `load` function
for you.

## Build the table

Connect the source to your table with `[nasTable]`, then add the features you want:

<!-- code
import { tableSource } from '@naswerks/ui-kit/table/source';

  readonly people = {
    list: tableSource<{ id: string; name: string; team: string }>({
      key: (row) => row.id,
      load: async () => ({ rows: [], total: 0 }),
    }),
  };
-->

```html
<div nasTableScroll>
  <table class="table table-fixed w-full" [nasTable]="people.list" nasInfiniteScroll>
    <thead nasStickyHeader>
      <tr>
        <th class="w-2/3" nasColumnSort="name">Name</th>
        <th class="w-1/3">Team</th>
      </tr>
    </thead>
    <tbody>
      @for (row of people.list.rows(); track row.id) {
      <tr [nasTableRow]="row.id">
        <td><a nasTableRowLink [routerLink]="['/people', row.id]">{{ row.name }}</a></td>
        <td>{{ row.team }}</td>
      </tr>
      }
    </tbody>
    <tbody nasTableState></tbody>
  </table>
</div>
```

This table sorts by name, keeps its header in view, loads more rows as you scroll, and opens a person when you click their row.

Here it is as one component, with its rows in an array:

```example
guide-tables-people
```

Import every directive you use, or Angular ignores it without an error:

<!-- code
// in './people'
import type { NasTableSource } from '@naswerks/ui-kit/table/source';
export declare class People {
  readonly list: NasTableSource<{ id: string; name: string; team: string }, string>;
}
-->

```ts
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { People } from './people';

@Component({
  selector: 'app-people-page',
  imports: [
    NasColumnSort,
    NasInfiniteScroll,
    NasStickyHeader,
    NasTable,
    NasTableRow,
    NasTableRowLink,
    NasTableScroll,
    NasTableState,
    RouterLink,
  ],
  templateUrl: './people-page.html',
})
export class PeoplePage {
  protected readonly people = inject(People);
}
```

These are the features you can add:

| Feature                         | Component                                                                                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Sorting                         | [Column sort](../../components/data/table-columns.md#column-sort)                                                                         |
| Filters                         | [Filters](../../components/data/table-columns.md#filters)                                                                                 |
| Row selection                   | [Row select](../../components/data/table-rows.md#row-select)                                                                              |
| Pages                           | [Pagination](../../components/navigation/pagination.md)                                                                                   |
| Infinite scroll                 | [Infinite scroll](../../components/data/table-scrolling.md#infinite-scroll)                                                               |
| Thousands of rows               | [Virtual rows](../../components/data/table-scrolling.md#virtual-rows)                                                                     |
| Sticky header                   | [Scroll area](../../components/data/table-scrolling.md#scroll-area)                                                                       |
| Pinned and resizable columns    | [Column pin](../../components/data/table-columns.md#column-pin) and [column resize](../../components/data/table-columns.md#column-resize) |
| Grouped rows and trees          | [Groups and trees](../../components/data/table-rows.md#groups-and-trees)                                                                  |
| Loading, empty and error states | [Table state](../../components/data/table.md#table-state)                                                                                 |

## Loading errors

If a page or a refresh fails, the rows on screen stay there. If the first load fails, or a new sort or filter, the table is empty and shows an
error. To keep the old rows in that case too, set `keepRowsOnError`.

Add `<tbody nasTableState></tbody>` to show the error with a Retry button. To build your own message, use the source's `failed()`, `error()`
and `retry()`.

## Page size

Use `setPageSize()` to let the user pick how many rows they see. A page can't be larger than `maxCount`:

```example
guide-tables-page-size
```

## Keep the view in your store

A table doesn't need a store, but a store can drive it. [`tableView`](../../components/data/table.md#saved-views) is the sort, the
filter, the page size and the columns as one value, and `set()` brings a saved one back with one request. Save the value in your store,
and call `set()` from an action, such as when the user picks a saved view:

<!-- code
// in '@ngxs/store'
export interface StateContext<T> {
  getState(): T;
  patchState(value: Partial<T>): void;
}
export declare function Action(action: unknown): MethodDecorator;
export declare function State<T>(options: { name: string; defaults: T }): ClassDecorator;
// in './people'
import type { NasTableSource, NasTableView } from '@naswerks/ui-kit/table/source';
export interface PeopleFilter {
  readonly name?: string;
}
export declare class People {
  readonly list: NasTableSource<{ id: string }, string, PeopleFilter>;
  readonly view: NasTableView<PeopleFilter>;
}
-->

```ts
import { Injectable, inject } from '@angular/core';
import type { NasTableViewValue } from '@naswerks/ui-kit/table/source';
import { Action, State, type StateContext } from '@ngxs/store';
import { People, type PeopleFilter } from './people';

type View = NasTableViewValue<PeopleFilter>;

export class SaveView {
  static readonly type = '[People] Save view';
  constructor(readonly name: string) {}
}

export class ApplyView {
  static readonly type = '[People] Apply view';
  constructor(readonly view: View) {}
}

@State<{ views: Record<string, View> }>({ name: 'people', defaults: { views: {} } })
@Injectable()
export class PeopleState {
  private readonly people = inject(People);

  @Action(SaveView)
  save(context: StateContext<{ views: Record<string, View> }>, { name }: SaveView) {
    context.patchState({ views: { ...context.getState().views, [name]: this.people.view.value() } });
  }

  @Action(ApplyView)
  apply(_context: StateContext<{ views: Record<string, View> }>, { view }: ApplyView) {
    return this.people.view.set(view);
  }
}
```

Keep the rows in the table source and not in the store. The source already ignores late results, keeps the selection through a refresh
and puts a saved row in place. To save only the sort, the filter and the page size, use the source's `question()` and `setQuestion()`
the same way.

## Show and hide columns

Put an `@if` around the column's header and its cell, and keep the visible columns in a signal:

```example
guide-tables-columns
```

Always keep the first column visible, because screen readers use it to identify the row.

### A menu in the column header

To sort or hide a column from its header, put a [menu](../../components/actions/menu.md) with three dots in the `<th>`. The items are your
own: the two sorts as radio buttons, then Hide. A second menu above the table shows a hidden column again.

```example
guide-tables-column-menu
```

Set `aria-sort` on the header yourself, so screen readers hear the direction. When a column hides, its header is gone, so move focus to the
menu that shows it again.

## Export to CSV

This example puts every value in quotes, so commas and line breaks don't break the file. It also escapes text that a spreadsheet would run
as a formula.

```example
guide-tables-csv
```

It exports the rows that are loaded. To export everything, create the file on your server with the same filters.

## Edit a cell

Put a control in the cell. Pause the source while the user is editing, so a refresh doesn't replace what they're typing:

<!-- code
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { tableSource } from '@naswerks/ui-kit/table/source';

  readonly teams: NasOption<string>[] = [{ value: 'north', label: 'North' }];
  readonly row = { id: 'p-1', team: 'north' };
  readonly list = tableSource<{ id: string; team: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
  save(row: { id: string }, team: string | null): void {}
-->

```html
<td>
  <nas-select [options]="teams" [value]="row.team" (valueChange)="save(row, $event)" (entered)="list.pause()" (left)="list.resume()" />
</td>
```

If the user can make several edits quickly, send them one at a time. Otherwise an older save can finish last and overwrite a newer one:

<!-- code
import { tableSource } from '@naswerks/ui-kit/table/source';

interface Person {
  readonly id: string;
  readonly team: string;
}

class People {
  readonly list = tableSource<Person>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
  readonly api = { setTeam: async (id: string, team: string): Promise<Person> => ({ id, team }) };

// the code
}
-->

```ts
/** The last save of each row. */
private readonly last = new Map<string, Promise<void>>();

save(row: Person, team: string) {
  const before = this.last.get(row.id) ?? Promise.resolve();
  const save = this.list.saving(() => before.then(() => this.api.setTeam(row.id, team)));
  this.last.set(
    row.id,
    save.then(
      (saved) => this.list.setRow(saved),
      () => void this.list.refreshRow(row.id), // the save failed: show what your server has
    ),
  );
}
```

If the source lives in a service, call `resume()` when the page is destroyed too. Firefox and Safari don't send a blur event when a page
goes away.

## Move rows

A drag can't be the only way to move a row, because not every user can drag. Give each row a
[menu](../../components/actions/menu.md) with the moves, save the new order, and refresh:

```example
guide-tables-move-rows
```

The menu's button is a normal button, so it works with a keyboard and a screen reader. After a move, put focus back on the row's button, and
say where the row went in an element with `role="status"`.

### Drag and drop

To let users drag a row too, add the Angular CDK's drag and drop to the rows. Keep the menu:

<!-- code
import type { CdkDragDrop } from '@angular/cdk/drag-drop';
import { tableSource } from '@naswerks/ui-kit/table/source';

  readonly list = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
  move(event: CdkDragDrop<{ id: string }[]>): void {}
-->

```html
<tbody cdkDropList (cdkDropListDropped)="move($event)">
  @for (row of list.rows(); track row.id) {
  <tr cdkDrag [nasTableRow]="row.id">
    …
  </tr>
  }
</tbody>
```

<!-- code
import { moveItemInArray, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { tableSource } from '@naswerks/ui-kit/table/source';

interface Person {
  readonly id: string;
}

class People {
  readonly list = tableSource<Person>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
  readonly api = { order: async (ids: readonly string[]): Promise<void> => undefined };

// the code
}
-->

```ts
move(event: CdkDragDrop<Person[]>) {
  const rows = [...this.list.rows()];
  moveItemInArray(rows, event.previousIndex, event.currentIndex);
  void this.list.saving(this.api.order(rows.map((row) => row.id))).then(() => this.list.refresh());
}
```

## Grouped headers

Use two header rows, with `colspan` for the groups and `rowspan` for columns without one:

```html
<thead nasStickyHeader>
  <tr>
    <th rowspan="2" nasColumnPin>Area</th>
    <th colspan="3" scope="colgroup">Editors</th>
    <th colspan="3" scope="colgroup">Viewers</th>
  </tr>
  <tr>
    <th scope="col">Read</th>
    <th scope="col">Write</th>
    <th scope="col">Share</th>
    <th scope="col">Read</th>
    <th scope="col">Write</th>
    <th scope="col">Share</th>
  </tr>
</thead>
```

## Right-click menu

Add `nasContextMenu` to the row. `targetsOf()` gives you the selected rows if the user clicked one of them, or only the row they clicked:

<!-- code
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { tableSource, type NasTableTargets } from '@naswerks/ui-kit/table/source';

  readonly row = { id: 'p-1' };
  readonly rowItems: readonly NasMenuItem[] = [{ id: 'archive', label: 'Archive' }];
  readonly list = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
  act(id: string, targets: NasTableTargets<string>): void {}
-->

```html
<tr
  [nasTableRow]="row.id"
  [nasContextMenu]="rowItems"
  nasContextMenuLabel="Row actions"
  (picked)="act($event, list.targetsOf(row.id))"
></tr>
```

## Rows that expand

To show more detail under a row, use the [row expansion helpers](../../components/data/table-rows.md#row-expansion-helpers). They remember which rows are open
and highlight a row after it changes.

## Test IDs

The rows and cells are your own markup, so you add the test IDs. Use the row's key rather than its position:

<!-- code
  readonly row = { id: 'p-1', name: 'Ada Park' };
-->

```html
<tr [nasTableRow]="row.id" [attr.data-testid]="'people-row-' + row.id">
  <td [attr.data-testid]="'people-cell-' + row.id + '-name'">{{ row.name }}</td>
</tr>
```

## Printing

A printed table includes every loaded row, even with virtual scrolling. Load the full list first if you need all of it on paper.
With virtual rows, call `window.print()` from a click or a timer, not from an `effect`.

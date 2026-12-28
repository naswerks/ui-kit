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
  - 'grouped headers'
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

```ts
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { NasPagination } from '@naswerks/ui-kit';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Country {
  readonly id: string;
  readonly name: string;
  readonly capital: string;
}

/** Stands in for your server's list. */
const COUNTRIES: readonly Country[] = Array.from({ length: 312 }, (_, i) => ({
  id: `c${i + 1}`,
  name: `Country ${i + 1}`,
  capital: `Capital ${i + 1}`,
}));

@Component({
  selector: 'app-countries',
  imports: [NasPagination, NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <table class="table table-fixed w-full" [nasTable]="list">
      <thead>
        <tr>
          <th class="w-1/2">Country</th>
          <th class="w-1/2">Capital</th>
        </tr>
      </thead>
      <tbody>
        @for (row of list.rows(); track row.id) {
          <tr>
            <td>{{ row.name }}</td>
            <td>{{ row.capital }}</td>
          </tr>
        }
      </tbody>
      <tbody nasTableState></tbody>
    </table>
    <div class="flex flex-wrap items-center justify-between gap-2 py-2">
      <p class="m-0 text-sm" role="status">{{ range() }}</p>
      <label class="flex items-center gap-2 text-sm">
        Rows per page
        <select #size class="select select-sm w-auto" (change)="list.setPageSize(+size.value)">
          @for (each of sizes; track each) {
            <option [value]="each" [selected]="each === list.pageSize()">{{ each }}</option>
          }
        </select>
      </label>
      <nas-pagination [currentPage]="list.page()" [totalPages]="list.pages() ?? 1" (pageChange)="list.setPage($event)" />
    </div>
  `,
})
export class Countries {
  protected readonly sizes = [25, 50, 100];
  protected readonly list = tableSource<Country>({
    key: (row) => row.id,
    pageSize: 25,
    maxCount: 100,
    load: async ({ start, count }) => ({ rows: COUNTRIES.slice(start, start + count), total: COUNTRIES.length }),
  });

  /** The rows on screen by their places in the list: "1–25 of 312". */
  protected readonly range = computed(() => {
    const shown = this.list.rows().length;
    if (shown === 0) return '';
    const places = `${this.list.start() + 1}–${this.list.start() + shown}`;
    const total = this.list.total();
    return total === null ? places : `${places} of ${total}`;
  });
}
```

## Show and hide columns

Put an `@if` around the column's header and its cell, and keep the visible columns in a signal:

```ts
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Country {
  readonly id: string;
  readonly name: string;
  readonly capital: string;
  readonly continent: string;
}

/** Stands in for your server's list. */
const COUNTRIES: readonly Country[] = [
  { id: 'fr', name: 'France', capital: 'Paris', continent: 'Europe' },
  { id: 'jp', name: 'Japan', capital: 'Tokyo', continent: 'Asia' },
  { id: 'ke', name: 'Kenya', capital: 'Nairobi', continent: 'Africa' },
];

type Column = 'capital' | 'continent';

@Component({
  selector: 'app-country-columns',
  imports: [NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="m-0 flex flex-wrap gap-4 border-0 p-0 text-sm">
      <legend class="sr-only">Columns shown</legend>
      @for (column of columns; track column.key) {
        <label class="flex items-center gap-2">
          <input type="checkbox" class="checkbox checkbox-sm" [checked]="shows(column.key)" (change)="toggle(column.key)" />
          {{ column.label }}
        </label>
      }
    </fieldset>
    <table class="table" [nasTable]="list">
      <thead>
        <tr>
          <th>Country</th>
          @if (shows('capital')) {
            <th>Capital</th>
          }
          @if (shows('continent')) {
            <th>Continent</th>
          }
        </tr>
      </thead>
      <tbody>
        @for (row of list.rows(); track row.id) {
          <tr>
            <td>{{ row.name }}</td>
            @if (shows('capital')) {
              <td>{{ row.capital }}</td>
            }
            @if (shows('continent')) {
              <td>{{ row.continent }}</td>
            }
          </tr>
        }
      </tbody>
      <tbody nasTableState></tbody>
    </table>
  `,
})
export class CountryColumns {
  protected readonly columns: readonly { readonly key: Column; readonly label: string }[] = [
    { key: 'capital', label: 'Capital' },
    { key: 'continent', label: 'Continent' },
  ];
  private readonly hidden = signal<ReadonlySet<Column>>(new Set());

  protected readonly list = tableSource<Country>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: COUNTRIES.slice(start, start + count), total: COUNTRIES.length }),
  });

  protected shows(column: Column): boolean {
    return !this.hidden().has(column);
  }

  protected toggle(column: Column): void {
    this.hidden.update((now) => {
      const next = new Set(now);
      if (!next.delete(column)) next.add(column);
      return next;
    });
  }
}
```

Always keep the first column visible, because screen readers use it to identify the row.

## Export to CSV

This example puts every value in quotes, so commas and line breaks don't break the file. It also escapes text that a spreadsheet would run
as a formula.

```ts
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Payment {
  readonly id: string;
  readonly payee: string;
  readonly note: string;
  readonly amount: number;
}

/** Stands in for your server's list. */
const PAYMENTS: readonly Payment[] = [
  { id: 'p1', payee: 'Park, Ada', note: 'The "blue" folder', amount: 120.5 },
  { id: 'p2', payee: 'Ben Ortiz', note: '=1+1', amount: -30 },
];

/** One value as a cell of a CSV file. */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  const formula = typeof value === 'string' && /^\s*[=+\-@]|^[\t\r\n]/.test(value);
  return `"${(formula ? `'${text}` : text).replaceAll('"', '""')}"`;
}

/** Rows as the text of a CSV file, a header row first. */
export function toCsv<Row>(rows: readonly Row[], columns: readonly { readonly label: string; value(row: Row): unknown }[]): string {
  const lines = [columns.map((column) => column.label), ...rows.map((row) => columns.map((column) => column.value(row)))];
  return lines.map((cells) => cells.map(csvCell).join(',')).join('\r\n');
}

@Component({
  selector: 'app-payments',
  imports: [NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="btn btn-sm" [disabled]="list.rows().length === 0" (click)="download()">Export to CSV</button>
    <table class="table" [nasTable]="list">
      <thead>
        <tr>
          <th>Payee</th>
          <th>Note</th>
          <th class="text-end">Amount</th>
        </tr>
      </thead>
      <tbody>
        @for (row of list.rows(); track row.id) {
          <tr>
            <td>{{ row.payee }}</td>
            <td>{{ row.note }}</td>
            <td class="text-end tabular-nums">{{ row.amount }}</td>
          </tr>
        }
      </tbody>
      <tbody nasTableState></tbody>
    </table>
  `,
})
export class Payments {
  private readonly document = inject(DOCUMENT);

  protected readonly list = tableSource<Payment>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: PAYMENTS.slice(start, start + count), total: PAYMENTS.length }),
  });

  protected download(): void {
    const csv = toCsv(this.list.rows(), [
      { label: 'Payee', value: (row) => row.payee },
      { label: 'Note', value: (row) => row.note },
      { label: 'Amount', value: (row) => row.amount },
    ]);
    // The mark at the start tells a spreadsheet that the file is UTF-8.
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = this.document.createElement('a');
    link.href = url;
    link.download = 'payments.csv';
    link.click();
    URL.revokeObjectURL(url);
  }
}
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

## Drag and drop rows

Use the Angular CDK's drag and drop on the rows, save the new order, and refresh:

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

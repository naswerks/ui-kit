---
title: 'Table rows'
description: 'Clickable rows, selection, groups, trees and rows that expand.'
order: 3
keywords:
  - 'row'
  - 'table'
  - 'grid'
  - 'row click'
  - 'keyboard'
  - 'select'
  - 'checkbox'
  - 'bulk'
  - 'select all'
  - 'group rows'
  - 'tree'
  - 'tree table'
  - 'nested rows'
  - 'group totals'
  - 'subtotal'
  - 'grand total'
  - 'server-side grouping'
  - 'show more'
  - 'expand'
  - 'rows'
  - 'flash'
  - 'record grid'
  - 'error'
  - 'validation'
  - 'cell'
  - 'table row'
  - 'row select'
  - 'groups and trees'
  - 'row expansion helpers'
  - 'cell error'
api:
  - 'NasTableRow'
  - 'NasTableRowLink'
  - 'NasRowSelect'
  - 'NasRowSelectAll'
  - 'groupRows'
  - 'treeRows'
  - 'NasSourceTreeRows'
  - 'NasTreeRow'
  - 'NasTreeRows'
  - 'NasGroupRowsOptions'
  - 'NasGroupTotals'
  - 'NasRowGroup'
  - 'NasRowExpansion'
  - 'NasRowTabs'
  - 'NasRowFlash'
  - 'NAS_FLASH_MS'
  - 'NasChangedMark'
  - 'markChanged'
  - 'NasCellError'
parts:
  - name: 'table-row'
    desc: 'The row.'
  - name: 'table-row-link'
    desc: 'The link or button of the row.'
  - name: 'row-select'
    desc: 'The checkbox of a row.'
  - name: 'row-select-all'
    desc: 'The checkbox in the header.'
  - name: 'cell-error'
    desc: 'The button with the icon.'
testIds:
  - name: '{id}'
    desc: 'Cell error: the button with the icon.'
kind: 'part'
since: '0.1.0'
changed: '0.14.0'
card:
  example: 'table-row-open'
  scale: 0.6
---

## Table row

Makes a whole table row clickable.

Add `[nasTableRow]="row.id"` to the row and `nasTableRowLink` to its link or button. Clicking anywhere on the row then follows that link. Other
buttons in the row still work on their own.

Click a row to open it, then click a star.

```example
table-row-open
```

### Without a table source

If you already have all your rows, write `nasTableRow` without a value.

```example
table-row-plain
```

## Row select

Checkboxes for selecting rows, with one in the header to select them all.

Add `[nasRowSelect]="row.id"` to a checkbox in each row, and `nasRowSelectAll` to one in the header. The selection stays when the user sorts,
filters or changes page. Only a selection made with `selectMatching()` is cleared when the filter changes.

```example
row-select-picks
```

The header checkbox selects every loaded row, also the ones you have to scroll to. To let users select every row on the server, add a button that calls `selectMatching()`. A row
can also be locked, with a reason that shows why it can't be selected.

If the header checkbox itself should select every row on the server, write it yourself:

<!-- code
import { tableSource } from '@naswerks/ui-kit/table/source';

protected readonly list = tableSource<{ id: string }>({ key: (row) => row.id, load: async () => ({ rows: [], total: 0 }) });
-->

```html
<input
  type="checkbox"
  class="checkbox checkbox-sm"
  aria-label="Select every matching row"
  [checked]="list.selection().matching"
  (change)="list.selection().matching ? list.clearSelection() : list.selectMatching()"
/>
```

Always check permissions on your server too, because the browser doesn't know about locked rows it hasn't loaded. See
[selection](table.md#selection).

## Groups and trees

Shows table rows in groups, or as a tree that opens and closes.

`groupRows` puts your rows under headings, up to two levels deep. `treeRows` shows the children of each row below it and loads them when the row
is opened. Both return a flat list, so you can draw it with one `@for`.

### Groups

```example
tree-rows-groups
```

### Totals

Pass `totals` to `groupRows` to add up each group. It's your own function of a group's rows, so a total can be a sum, an average, a
count, or several of them. `totalsOf(key)` returns a group's totals, and `total()` returns them for every row, such as for a row in
the table's `<tfoot>`.

```example
tree-rows-totals
```

A closed group keeps its totals. The totals are of the rows that are loaded, so they're right for a list that holds all its rows. For a
list on a server, `totals` gets the group as its second argument: return what your server counted for it.

### Folders

These folders show what can happen when one is opened: it has files, it's empty, it fails the first time, or the user has no access.

```example
tree-rows-folders
```

Each open row has `children`, which is `loading`, `ready`, `empty`, `error` or `denied`. Show it on the row, so a folder that failed doesn't look
empty. To try again, call `loadChildren(key)` on the source.

If your tree is long, combine it with [virtual rows](table-scrolling.md#virtual-rows): loop over `tree.rowsOf(shown.rows())`. If your
grouped list is long, bind the groups to virtual rows: `[nasVirtualRows]="groups"`.

### Groups from a server

`groupRows` groups the rows the browser holds. When the list is too long for that, let your server group it: the groups are the top
rows of a tree, each with the count and totals your server worked out, and a group's rows load when it opens.

Set `childPageSize` on the source, so a group loads that many rows at a time. While the server holds more, the tree has a row with
`kind: 'more'` under the loaded ones. Draw a button in it that calls `tree.loadMore(row.parent)`.

```example
tree-rows-server
```

Your `load` function answers both: the groups when the request has no `parentKey`, and one group's rows from `start` when it has.
A `more` row has the number of rows still on the server in `count`, and `loading` or `error` in `children` while the next ones
load. The sort and the filter go to your server with every request, so it sorts the groups and their rows.

## Row expansion helpers

Helpers for table rows that open to show more detail.

`NasRowExpansion` remembers which rows are open, `NasRowTabs` remembers the open tab in each row, and `NasRowFlash` highlights a row after it
changes. They all use the row's ID, so rows stay open when the list reloads. These helpers are still `experimental`, so they may change.

```ts
import { Component } from '@angular/core';
import { NasRowExpansion, NasRowFlash, NasRowTabs } from '@naswerks/ui-kit';

@Component({ selector: 'app-orders', templateUrl: './orders.html' })
export class Orders {
  protected readonly open = new NasRowExpansion();
  protected readonly tabs = new NasRowTabs();
  protected readonly flash = new NasRowFlash();

  protected opened(id: string): void {
    this.open.toggle(id); // true when it opened
  }

  protected changed(id: string): void {
    this.flash.flash(id); // the row is tinted for NAS_FLASH_MS, one second
  }
}
```

<!-- code
import { NasRowExpansion, NasRowFlash, NasRowTabs, type NasTab } from '@naswerks/ui-kit';
readonly orders = () => [{ id: 'a1' }];
readonly detailTabs: NasTab[] = [];
readonly open = new NasRowExpansion();
readonly tabs = new NasRowTabs();
readonly flash = new NasRowFlash();
opened(id: string): void {
  this.open.toggle(id);
}
-->

```html
<tbody>
  @for (order of orders(); track order.id) {
  <tr [class.bg-base-200]="flash.has(order.id)" (click)="opened(order.id)">
    …
  </tr>
  @if (open.has(order.id)) {
  <tr>
    <td colspan="4">
      <nas-tabs [tabs]="detailTabs" [active]="tabs.of(order.id)" (activeChange)="tabs.set(order.id, $event)" />
    </td>
  </tr>
  } }
</tbody>
```

## Cell error

An icon for a table cell with a problem. The message shows on hover.

Add `<nas-cell-error [message]="problem" />` next to the value in the cell. The cell is your own markup, so you can put a button beside
the icon that loads the row again with the source's `refreshRow()`.

```example
cell-error-readings
```

## Keyboard

**Table row.** Tab moves to the link in each row, and Enter opens it.

**Row select.** Tab moves to each checkbox, and Space selects the row.

**Cell error.** Tab moves to the icon and shows the message.

## Accessibility

**Table row.** Screen readers read the row's link like any other link.

**Row select.** Give each checkbox a name, such as "Select Budget".

**Cell error.** Screen readers read the message as the name of the icon.

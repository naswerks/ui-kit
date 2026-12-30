import { JsonPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { NasColumnResize } from '@naswerks/ui-kit/table/resize';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable, localRows, tableSource, tableView } from '@naswerks/ui-kit/table/source';

interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
  readonly city: string;
}

const PEOPLE: readonly Person[] = [
  { id: 'p1', name: 'Ada Park', team: 'Compilers', city: 'Leeds' },
  { id: 'p2', name: 'Grace Lund', team: 'Networks', city: 'Bergen' },
  { id: 'p3', name: 'Tomas Reyes', team: 'Compilers', city: 'Porto' },
];

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'team', label: 'Team' },
  { key: 'city', label: 'City' },
] as const;

/** A table's view as one value: its sort, the widths a user gave its columns and the ones they hid, kept in the browser. */
@Component({
  selector: 'nas-example-table-view-saved',
  imports: [NasTable, NasColumnSort, NasColumnResize, JsonPipe],
  templateUrl: './table-view-saved.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTableViewSaved {
  protected readonly columns = COLUMNS;
  protected readonly people = tableSource<Person>({ key: (row) => row.id, load: localRows(PEOPLE) });
  protected readonly view = tableView(this.people, { storageKey: 'nas-example.people-view' });
  /** The width a column has until a user gives it another, in pixels. */
  protected readonly columnWidth = 200;
  /** The table is as wide as the columns it draws, so a column can be made wider than the box. */
  protected readonly width = computed(() =>
    this.view.shown(COLUMNS).reduce((sum, column) => sum + (this.view.widthOf(column.key) ?? this.columnWidth), 0),
  );

  protected show(key: string, event: Event): void {
    this.view.setHidden(key, !(event.target as HTMLInputElement).checked);
  }
}

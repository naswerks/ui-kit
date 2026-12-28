import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource, type NasTableSortKey } from '@naswerks/ui-kit/table/source';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';

interface City {
  readonly id: string;
  readonly name: string;
  readonly people: number;
}

const CITIES: readonly City[] = [
  { id: 'c1', name: 'Harrow Bay', people: 41200 },
  { id: 'c2', name: 'Elm Crossing', people: 8900 },
  { id: 'c3', name: 'Fairmont', people: 120400 },
  { id: 'c4', name: 'Dunmore', people: 15300 },
];

/** Sorted as the load reads the sort: in memory here, by a server in a real page. */
function sorted(rows: readonly City[], sort: readonly NasTableSortKey[]): City[] {
  return [...rows].sort((a, b) => {
    for (const { key, dir } of sort) {
      const x = a[key as keyof City];
      const y = b[key as keyof City];
      if (x !== y) return (x < y ? -1 : 1) * (dir === 'asc' ? 1 : -1);
    }
    return 0;
  });
}

/** Headers that sort: a press sorts ascending, then descending, then not at all; Shift adds a column. */
@Component({
  selector: 'nas-example-column-sort-names',
  imports: [NasTable, NasColumnSort],
  templateUrl: './column-sort-names.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleColumnSortNames {
  protected readonly cities = tableSource<City>({
    key: (row) => row.id,
    load: async ({ start, count, sort }) => ({ rows: sorted(CITIES, sort).slice(start, start + count), total: CITIES.length }),
  });
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasPagination } from '@naswerks/ui-kit';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';

interface Trail {
  readonly id: string;
  readonly name: string;
  readonly km: number;
}

const TRAILS: readonly Trail[] = [
  { id: 't1', name: 'Marsh Boardwalk', km: 2.4 },
  { id: 't2', name: 'Alder Loop', km: 5.1 },
  { id: 't3', name: 'Quarry Rim', km: 11.8 },
  { id: 't4', name: 'Heron Point', km: 3.6 },
  { id: 't5', name: 'Cedar Hollow', km: 7.9 },
  { id: 't6', name: 'Old Mill Track', km: 14.2 },
  { id: 't7', name: 'Fern Gully', km: 1.8 },
  { id: 't8', name: 'Birch Ridge', km: 9.3 },
  { id: 't9', name: 'Stone Bridge Way', km: 6.5 },
  { id: 't10', name: 'Juniper Flats', km: 4.7 },
];

/** A table from an array: sorted by name at first, four rows to a page. */
@Component({
  selector: 'nas-example-table-local',
  imports: [NasColumnSort, NasPagination, NasTable],
  templateUrl: './table-local.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTableLocal {
  protected readonly trails = tableSource<Trail>({
    key: (row) => row.id,
    pageSize: 4,
    sort: [{ key: 'name', dir: 'asc' }],
    load: localRows(TRAILS),
  });
}

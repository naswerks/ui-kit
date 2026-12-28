import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { columnsOf } from '@naswerks/ui-kit/table/columns';

type Reading = Readonly<Record<string, string | number>>;

/** Readings whose measures are known only when they arrive: one row a station, one column a measure. */
const READINGS: readonly Reading[] = ['North field', 'River gauge', 'Hill mast'].map((station, s) => ({
  station,
  ...Object.fromEntries(Array.from({ length: 52 }, (_, m) => [`measure${m + 1}`, ((s + 2) * (m + 3) * 7) % 100])),
}));

/** Fifty-two columns built from the data at run time, each its key, words and width; the first column pinned. */
@Component({
  selector: 'nas-example-columns-readings',
  imports: [NasTable, NasColumnPin],
  templateUrl: './columns-readings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleColumnsReadings {
  protected readonly readings = tableSource<Reading>({
    key: (row) => String(row['station']),
    load: async ({ start, count }) => ({ rows: READINGS.slice(start, start + count), total: READINGS.length }),
  });
  protected readonly columns = computed(() => columnsOf(this.readings.rows(), { skip: ['station'], min: 96 }));
  protected readonly width = computed(() => 160 + this.columns().reduce((sum, column) => sum + column.width, 0));
}

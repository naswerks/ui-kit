import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnGap, NasVirtualColumn, NasVirtualColumns } from '@naswerks/ui-kit/table/virtual-columns';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

interface Sensor {
  readonly id: string;
  readonly name: string;
  /** The sensor's number, from 1. */
  readonly n: number;
}

const SENSORS: readonly Sensor[] = Array.from({ length: 1000 }, (_, i) => ({ id: `s${i + 1}`, name: `Sensor ${i + 1}`, n: i + 1 }));

/** A column for each of 200 days: its key, its label, its width in pixels, and the day's number. */
const DAYS = Array.from({ length: 200 }, (_, i) => ({ key: `d${i + 1}`, label: `Day ${i + 1}`, width: 96, n: i + 1 }));

/** 1,000 rows of 200 columns, with virtual rows and virtual columns: a few hundred cells are drawn, and the name stays pinned. */
@Component({
  selector: 'nas-example-virtual-columns-wide',
  imports: [
    NasTable,
    NasTableScroll,
    NasStickyHeader,
    NasTableRow,
    NasColumnPin,
    NasVirtualRows,
    NasVirtualColumns,
    NasVirtualColumn,
    NasColumnGap,
  ],
  templateUrl: './virtual-columns-wide.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleVirtualColumnsWide {
  protected readonly days = DAYS;
  protected readonly sensors = tableSource<Sensor>({ key: (row) => row.id, pageSize: SENSORS.length, load: localRows(SENSORS) });

  /** A sensor's reading on a day. */
  protected reading(sensor: number, day: number): number {
    return (sensor * 31 + day * 17) % 1000;
  }
}

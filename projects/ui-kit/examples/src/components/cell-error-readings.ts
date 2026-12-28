import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasCellError } from '@naswerks/ui-kit/table/cell-error';

interface Gauge {
  readonly id: string;
  readonly name: string;
  readonly value: number | null;
  readonly problem: string | null;
}

const GAUGES: readonly Gauge[] = [
  { id: 'g1', name: 'Boiler', value: 71, problem: null },
  { id: 'g2', name: 'Cold store', value: 9, problem: 'Above the limit of 5' },
  { id: 'g3', name: 'Pump', value: null, problem: 'No reading since 06:00' },
];

/** A cell's error, one mark in every cell that has one: its words on hover, on keyboard focus and to a screen reader. */
@Component({
  selector: 'nas-example-cell-error-readings',
  imports: [NasTable, NasCellError],
  templateUrl: './cell-error-readings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleCellErrorReadings {
  protected readonly gauges = tableSource<Gauge>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: GAUGES.slice(start, start + count), total: GAUGES.length }),
  });
}

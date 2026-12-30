import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnResize } from '@naswerks/ui-kit/table/resize';

interface Trip {
  readonly id: string;
  readonly place: string;
  readonly guide: string;
  readonly notes: string;
}

const TRIPS: readonly Trip[] = [
  { id: 't1', place: 'The old lighthouse at the end of the north pier', guide: 'Ada', notes: 'Bring a coat.' },
  { id: 't2', place: 'Mill', guide: 'Grace', notes: 'Shut Mondays.' },
];

/** A column sized to its content: by itself when the rows first draw, and from its handle's menu or a double-click later. */
@Component({
  selector: 'nas-example-column-resize-fit',
  imports: [NasTable, NasColumnResize],
  templateUrl: './column-resize-fit.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleColumnResizeFit {
  protected readonly trips = tableSource<Trip>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: TRIPS.slice(start, start + count), total: TRIPS.length }),
  });
  protected readonly width = signal<number | null>(null);
}

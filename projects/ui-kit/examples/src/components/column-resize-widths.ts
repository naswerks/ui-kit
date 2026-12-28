import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnResize } from '@naswerks/ui-kit/table/resize';

interface Note {
  readonly id: string;
  readonly title: string;
  readonly body: string;
}

const NOTES: readonly Note[] = [
  { id: 'n1', title: 'Opening hours', body: 'The front desk opens at eight on weekdays and at ten on Saturdays.' },
  { id: 'n2', title: 'Parking', body: 'Visitors park on the east side; the west side is for deliveries.' },
];

/** Columns a person widens or narrows: drag the edge of a header cell, or focus it and use the arrow keys. */
@Component({
  selector: 'nas-example-column-resize-widths',
  imports: [NasTable, NasColumnResize],
  templateUrl: './column-resize-widths.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleColumnResizeWidths {
  protected readonly notes = tableSource<Note>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: NOTES.slice(start, start + count), total: NOTES.length }),
  });
  protected readonly width = signal<number | null>(null);
}

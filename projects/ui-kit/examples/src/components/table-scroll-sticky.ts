import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';

interface Reading {
  readonly id: string;
  readonly hour: string;
  readonly level: number;
}

const READINGS: readonly Reading[] = Array.from({ length: 24 }, (_, hour) => ({
  id: `r${hour}`,
  hour: `${String(hour).padStart(2, '0')}:00`,
  level: 40 + ((hour * 7) % 23),
}));

/** A scroll area the page sizes, its header held at the top while the rows scroll under it. */
@Component({
  selector: 'nas-example-table-scroll-sticky',
  imports: [NasTable, NasTableScroll, NasStickyHeader],
  templateUrl: './table-scroll-sticky.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTableScrollSticky {
  protected readonly readings = tableSource<Reading>({
    key: (row) => row.id,
    pageSize: 24,
    load: async ({ start, count }) => ({ rows: READINGS.slice(start, start + count), total: READINGS.length }),
  });
}

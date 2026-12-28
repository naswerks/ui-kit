import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Entry {
  readonly id: string;
  readonly text: string;
}

const ENTRIES: readonly Entry[] = Array.from({ length: 60 }, (_, i) => ({ id: `e${i + 1}`, text: `Entry ${i + 1}` }));

/** The next page appended as the end of the rows comes near, 15 at a time, until the list ends. */
@Component({
  selector: 'nas-example-infinite-scroll-append',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasInfiniteScroll, NasTableState],
  templateUrl: './infinite-scroll-append.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleInfiniteScrollAppend {
  protected readonly entries = tableSource<Entry>({
    key: (row) => row.id,
    pageSize: 15,
    mode: 'append',
    load: async ({ start, count }) => ({ rows: ENTRIES.slice(start, start + count), total: ENTRIES.length }),
  });
}

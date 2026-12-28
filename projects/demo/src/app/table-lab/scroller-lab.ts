import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { demoRecords, serverDelay, sortRows, type DemoRecord } from './table-data';

const RECORDS = demoRecords(2000);

/**
 * A list inside a scroller of the page's own, not `nasTableScroll`: 2,000 records, 50 at a time, drawn as virtual rows and appended
 * as the end comes near. "Fail the next read" makes the next request fail, once.
 */
@Component({
  selector: 'demo-scroller-lab',
  imports: [NasTable, NasStickyHeader, NasColumnSort, NasTableRow, NasTableRowLink, NasTableState, NasInfiniteScroll, NasVirtualRows],
  templateUrl: './scroller-lab.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScrollerLab {
  private failing = false;

  protected readonly list = tableSource<DemoRecord>({
    key: (row) => row.id,
    pageSize: 50,
    maxCount: 100,
    mode: 'append',
    load: async ({ start, count, sort, signal }) => {
      const fails = this.failing;
      this.failing = false;
      await serverDelay(signal, 20);
      if (fails) throw new Error('The records could not be read');
      const rows = sortRows(RECORDS, sort);
      return { rows: rows.slice(start, start + count), total: rows.length };
    },
  });

  protected failNext(): void {
    this.failing = true;
  }
}

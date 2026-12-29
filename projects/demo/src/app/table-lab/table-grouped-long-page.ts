import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGlyph } from '@naswerks/ui-kit/core';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { groupRows } from '@naswerks/ui-kit/table/tree';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { demoRecords, type DemoRecord } from './table-data';

const RECORDS = demoRecords(10_000);

/**
 * A long grouped list: 10,000 records under their team and then their owner, the headings and the rows drawn as one window of
 * virtual rows. A heading closes and opens its group.
 */
@Component({
  selector: 'demo-table-grouped-long-page',
  imports: [NasGlyph, NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasVirtualRows],
  templateUrl: './table-grouped-long-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableGroupedLongPage {
  protected readonly list = tableSource<DemoRecord>({ key: (row) => row.id, pageSize: RECORDS.length, load: localRows(RECORDS) });
  protected readonly groups = groupRows(() => this.list.rows(), { by: (row) => [row.team, row.owner], key: (row) => row.id });
}

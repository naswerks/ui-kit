import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { CASE } from './case';
import { columnsFor, heightOf } from './data';
import { localList } from './kit-list';

/** The kit's table over rows the page holds: virtual rows, a sticky header, a sort on every column, every column drawn. */
@Component({
  selector: 'bench-kit-rows',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasColumnSort, NasVirtualRows],
  templateUrl: './kit-rows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitRows {
  protected readonly columns = columnsFor(CASE.columns);
  protected readonly width = this.columns.reduce((sum, column) => sum + column.width, 0);
  /** Rows of three heights take each row's own; rows of one height take it from the row's class. */
  protected readonly uneven = CASE.heights === 3;
  protected readonly heightOf = heightOf;
  protected readonly list = localList();
}

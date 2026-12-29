import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { CASE } from './case';
import { columnsFor, heightOf } from './data';
import { localList } from './kit-list';

/**
 * The same table with no virtual rows: every row of the list is drawn. It is what the kit's check must find slow, so the check's
 * self-test runs over it.
 */
@Component({
  selector: 'bench-kit-every-row',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasColumnSort],
  templateUrl: './kit-every-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitEveryRow {
  protected readonly columns = columnsFor(CASE.columns);
  protected readonly width = this.columns.reduce((sum, column) => sum + column.width, 0);
  /** Rows of three heights take each row's own; rows of one height take it from the row's class. */
  protected readonly uneven = CASE.heights === 3;
  protected readonly heightOf = heightOf;
  protected readonly list = localList();
}

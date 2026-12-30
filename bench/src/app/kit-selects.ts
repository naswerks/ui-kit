import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { OWNERS, STATUSES, columnsFor, optionsOf } from './data';
import { localList } from './kit-list';

/** The kit's table with a select in four cells of every row, as a page that edits its rows in place draws them. */
@Component({
  selector: 'bench-kit-selects',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasColumnSort, NasVirtualRows, NasSelect],
  templateUrl: './kit-selects.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitSelects {
  protected readonly columns = columnsFor(6);
  protected readonly width = this.columns.reduce((sum, column) => sum + column.width, 0);
  protected readonly list = localList();
  protected readonly statuses = optionsOf(STATUSES);
  protected readonly owners = optionsOf(OWNERS);
}

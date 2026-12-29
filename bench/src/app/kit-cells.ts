import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { BadgeCell, LinkCell } from './cells';
import { columnsFor } from './data';
import { localList } from './kit-list';

/** The kit's table with two columns drawn by Angular components: the name as a link, the status as a badge. */
@Component({
  selector: 'bench-kit-cells',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasColumnSort, NasVirtualRows, BadgeCell, LinkCell],
  templateUrl: './kit-cells.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitCells {
  protected readonly columns = columnsFor(6);
  protected readonly width = this.columns.reduce((sum, column) => sum + column.width, 0);
  protected readonly list = localList();
}

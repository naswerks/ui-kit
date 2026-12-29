import { ChangeDetectionStrategy, Component, type Type } from '@angular/core';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { NasColumnGap, NasVirtualColumn, NasVirtualColumns } from '@naswerks/ui-kit/table/virtual-columns';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { CASE } from '../app/case';
import { columnsFor } from '../app/data';
import { localList } from '../app/kit-list';

/** A wide table with the kit's virtual columns: only the columns near the screen are drawn, in the header and in every row. */
@Component({
  selector: 'bench-kit-wide',
  imports: [
    NasTable,
    NasTableScroll,
    NasStickyHeader,
    NasTableRow,
    NasColumnSort,
    NasVirtualRows,
    NasVirtualColumns,
    NasColumnGap,
    NasVirtualColumn,
  ],
  templateUrl: './virtual-columns.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Wide {
  protected readonly columns = columnsFor(CASE.columns);
  protected readonly list = localList();
}

/** The component that draws a wide table with virtual columns. */
export const KitWide: Type<unknown> | null = Wide;

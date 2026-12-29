import { cursorLoad } from '@parts/graphql';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { CASE } from './case';
import type { Filters } from './connection';
import { columnsFor, type Row } from './data';
import { setHandle } from './handle';
import { serverHandle } from './kit-server';

/** A server's list read page after page, over cursor paging: `append` mode, the next page asked for as the end comes near. */
@Component({
  selector: 'bench-kit-append',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasColumnSort, NasVirtualRows, NasInfiniteScroll],
  templateUrl: './kit-append.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitAppend {
  protected readonly columns = columnsFor(6);
  protected readonly width = this.columns.reduce((sum, column) => sum + column.width, 0);
  protected readonly list = tableSource<Row, string, Filters>({
    key: (row) => row.id,
    pageSize: 100,
    mode: 'append',
    filter: {},
    load: cursorLoad(CASE.api),
  });

  constructor() {
    setHandle(serverHandle(this.list));
  }
}

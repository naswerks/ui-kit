import { offsetLoad } from '@parts/graphql';
import { ChangeDetectionStrategy, Component, type Type } from '@angular/core';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { CASE } from '../app/case';
import type { Filters } from '../app/connection';
import { columnsFor, type Row } from '../app/data';
import { setHandle } from '../app/handle';
import { serverHandle } from '../app/kit-server';

/**
 * A server's list a person scrolls anywhere in at once: `blocks` mode, the whole list's height from the first answer, a hundred
 * rows read as they come on screen. The wait for a fast scroll to stop and the most blocks kept come from the page's address.
 */
@Component({
  selector: 'bench-kit-blocks',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasColumnSort, NasVirtualRows],
  templateUrl: './blocks.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Blocks {
  protected readonly columns = columnsFor(6);
  protected readonly width = this.columns.reduce((sum, column) => sum + column.width, 0);
  protected readonly list = tableSource<Row, string, Filters>({
    key: (row) => row.id,
    pageSize: 100,
    mode: 'blocks',
    filter: {},
    loadDelay: CASE.wait,
    ...(CASE.limit > 0 ? { maxBlocks: CASE.limit } : {}),
    load: offsetLoad(CASE.api),
  });

  constructor() {
    setHandle(serverHandle(this.list));
  }
}

/** The component that draws a server's list in `blocks` mode. */
export const KitBlocks: Type<unknown> | null = Blocks;

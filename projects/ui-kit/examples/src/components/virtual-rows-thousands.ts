import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

interface Parcel {
  readonly id: string;
  readonly code: string;
  readonly weight: number;
}

const PARCELS: readonly Parcel[] = Array.from({ length: 5000 }, (_, i) => ({
  id: `p${i + 1}`,
  code: `PK${String(i + 1).padStart(5, '0')}`,
  weight: 1 + ((i * 37) % 290) / 10,
}));

/** 5,000 rows loaded, a few dozen drawn: the rows near the screen between two spacer rows, the table's size told to a reader. */
@Component({
  selector: 'nas-example-virtual-rows-thousands',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasVirtualRows],
  templateUrl: './virtual-rows-thousands.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleVirtualRowsThousands {
  protected readonly parcels = tableSource<Parcel>({
    key: (row) => row.id,
    pageSize: 5000,
    load: async ({ start, count }) => ({ rows: PARCELS.slice(start, start + count), total: PARCELS.length }),
  });
}

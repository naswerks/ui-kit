import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnGap, NasVirtualColumn, NasVirtualColumns } from '@naswerks/ui-kit/table/virtual-columns';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

interface Site {
  readonly id: string;
  readonly name: string;
  /** The site's number, from 1. */
  readonly n: number;
}

const SITES: readonly Site[] = Array.from({ length: 1000 }, (_, i) => ({ id: `s${i + 1}`, name: `Site ${i + 1}`, n: i + 1 }));

/** A column for each of 5,000 hours: its key, its label, its width in pixels, and the hour's number. */
const HOURS = Array.from({ length: 5000 }, (_, i) => ({ key: `h${i + 1}`, label: `Hour ${i + 1}`, width: 96, n: i + 1 }));

/** 1,000 rows of 5,000 columns: five million cells, of which a few hundred are drawn. */
@Component({
  selector: 'nas-example-guide-table-performance-columns',
  imports: [
    NasTable,
    NasTableScroll,
    NasStickyHeader,
    NasTableRow,
    NasColumnPin,
    NasVirtualRows,
    NasVirtualColumns,
    NasVirtualColumn,
    NasColumnGap,
  ],
  templateUrl: './guide-table-performance-columns.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideTablePerformanceColumns {
  protected readonly hours = HOURS;
  protected readonly sites = tableSource<Site>({ key: (row) => row.id, pageSize: SITES.length, load: localRows(SITES) });

  /** A site's reading in an hour. */
  protected reading(site: number, hour: number): number {
    return (site * 31 + hour * 17) % 1000;
  }
}

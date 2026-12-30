import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGlyph } from '@naswerks/ui-kit';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { treeRows } from '@naswerks/ui-kit/table/tree';

/** A region, which holds orders, or one of its orders. */
interface Line {
  readonly id: string;
  readonly name: string;
  readonly amount: number;
  /** How many orders a region holds, as its server counted them. An order has none. */
  readonly orders?: number;
}

const REGIONS: readonly Line[] = [
  { id: 'West', name: 'West', orders: 7, amount: 1540 },
  { id: 'East', name: 'East', orders: 2, amount: 390 },
];

/** A region's orders as its server holds them. */
const ordersOf = (region: Line): Line[] =>
  Array.from({ length: region.orders ?? 0 }, (_, at) => ({ id: `${region.id}-${at + 1}`, name: `Order ${at + 1}`, amount: 100 + at * 40 }));

/** Groups read from a server: the regions with their counts and sums first, then a region's orders three at a time as it opens. */
@Component({
  selector: 'nas-example-tree-rows-server',
  imports: [NasTable, NasTableState, NasGlyph],
  templateUrl: './tree-rows-server.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTreeRowsServer {
  protected readonly lines = tableSource<Line>({
    key: (row) => row.id,
    childPageSize: 3,
    // A server answers two questions here: the groups, and one group's rows from `start`.
    load: async ({ start, count, parentKey }) => {
      const region = REGIONS.find((each) => each.id === parentKey);
      const rows = region ? ordersOf(region) : REGIONS;
      return { rows: rows.slice(start, start + count), total: rows.length };
    },
  });
  protected readonly tree = treeRows(this.lines, { hasChildren: (row) => row.orders !== undefined });
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGlyph } from '@naswerks/ui-kit';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { groupRows } from '@naswerks/ui-kit/table/tree';

interface Order {
  readonly id: string;
  readonly customer: string;
  readonly region: string;
  readonly amount: number;
}

const ORDERS: readonly Order[] = [
  { id: 'o1', customer: 'Harbor Books', region: 'West', amount: 120 },
  { id: 'o2', customer: 'Hill Bakery', region: 'West', amount: 45 },
  { id: 'o3', customer: 'Mill Supply', region: 'East', amount: 310 },
  { id: 'o4', customer: 'North Pier Cafe', region: 'West', amount: 80 },
];

/** Orders grouped by region, each heading with the sum and the count of its orders, and the whole list's in the table's foot. */
@Component({
  selector: 'nas-example-tree-rows-totals',
  imports: [NasTable, NasGlyph],
  templateUrl: './tree-rows-totals.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTreeRowsTotals {
  protected readonly orders = tableSource<Order>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: ORDERS.slice(start, start + count), total: ORDERS.length }),
  });
  protected readonly grouped = groupRows(() => this.orders.rows(), {
    by: (row) => [row.region],
    key: (row) => row.id,
    totals: (rows) => ({ orders: rows.length, amount: rows.reduce((sum, row) => sum + row.amount, 0) }),
  });
}

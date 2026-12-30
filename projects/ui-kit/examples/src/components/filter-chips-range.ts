import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnFilter, NasFilterChips, matchColumnFilters, type NasColumnFilters } from '@naswerks/ui-kit/table/filters';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Order {
  readonly id: string;
  readonly customer: string;
  readonly amount: number;
  readonly due: string;
}

const ORDERS: readonly Order[] = [
  { id: 'o1', customer: 'Harbor Books', amount: 120, due: '2026-03-04' },
  { id: 'o2', customer: 'Hill Bakery', amount: 45, due: '2026-03-18' },
  { id: 'o3', customer: 'Mill Supply', amount: 310, due: '2026-04-02' },
  { id: 'o4', customer: 'North Pier Cafe', amount: 80, due: '2026-04-20' },
];

/** A range for a column, one control an end: an amount from a number up to another, and orders due from a date on. */
@Component({
  selector: 'nas-example-filter-chips-range',
  imports: [NasTable, NasColumnFilter, NasFilterChips, NasTableState],
  templateUrl: './filter-chips-range.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleFilterChipsRange {
  protected readonly orders = tableSource<Order, string, NasColumnFilters>({
    key: (row) => row.id,
    filter: { amount: { from: 50 } },
    load: localRows(ORDERS, { filter: matchColumnFilters() }),
  });
}

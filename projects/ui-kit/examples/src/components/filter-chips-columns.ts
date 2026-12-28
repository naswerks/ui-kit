import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnFilter, NasFilterChips, type NasColumnFilters } from '@naswerks/ui-kit/table/filters';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Book {
  readonly id: string;
  readonly title: string;
  readonly shelf: string;
  readonly state: string;
}

const BOOKS: readonly Book[] = [
  { id: 'b1', title: 'Tides and Harbours', shelf: 'A', state: 'In' },
  { id: 'b2', title: 'A Year of Bread', shelf: 'B', state: 'Out' },
  { id: 'b3', title: 'Small Engines', shelf: 'A', state: 'Out' },
  { id: 'b4', title: 'The Quiet Orchard', shelf: 'C', state: 'In' },
];

/** A filter slot under each header, kept as one value per column, and the filter as chips: one removable, Clear all. */
@Component({
  selector: 'nas-example-filter-chips-columns',
  imports: [NasTable, NasStickyHeader, NasColumnFilter, NasFilterChips, NasTableState],
  templateUrl: './filter-chips-columns.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleFilterChipsColumns {
  protected readonly books = tableSource<Book, string, NasColumnFilters>({
    key: (row) => row.id,
    filter: { state: 'Out' },
    load: async ({ start, count, filter }) => {
      const title = String(filter['title'] ?? '').toLowerCase();
      const kept = BOOKS.filter(
        (b) =>
          b.title.toLowerCase().includes(title) &&
          (!filter['shelf'] || b.shelf === filter['shelf']) &&
          (!filter['state'] || b.state === filter['state']),
      );
      return { rows: kept.slice(start, start + count), total: kept.length };
    },
  });
}

import { ChangeDetectionStrategy, Component, computed } from '@angular/core';
import { NasPagination } from '@naswerks/ui-kit';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Country {
  readonly id: string;
  readonly name: string;
  readonly capital: string;
}

/** Stands in for your server's list. */
const COUNTRIES: readonly Country[] = Array.from({ length: 312 }, (_, i) => ({
  id: `c${i + 1}`,
  name: `Country ${i + 1}`,
  capital: `Capital ${i + 1}`,
}));

/** A table whose user picks how many rows a page holds. */
@Component({
  selector: 'nas-example-guide-tables-page-size',
  imports: [NasPagination, NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-tables-page-size.html',
})
export class NasExampleGuideTablesPageSize {
  protected readonly sizes = [5, 10, 25];
  protected readonly list = tableSource<Country>({
    key: (row) => row.id,
    pageSize: 5,
    maxCount: 25,
    load: async ({ start, count }) => ({ rows: COUNTRIES.slice(start, start + count), total: COUNTRIES.length }),
  });

  /** The rows on screen by their places in the list: "1–5 of 312". */
  protected readonly range = computed(() => {
    const shown = this.list.rows().length;
    if (shown === 0) return '';
    const places = `${this.list.start() + 1}–${this.list.start() + shown}`;
    const total = this.list.total();
    return total === null ? places : `${places} of ${total}`;
  });
}

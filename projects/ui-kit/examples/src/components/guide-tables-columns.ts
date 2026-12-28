import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Country {
  readonly id: string;
  readonly name: string;
  readonly capital: string;
  readonly continent: string;
}

/** Stands in for your server's list. */
const COUNTRIES: readonly Country[] = [
  { id: 'fr', name: 'France', capital: 'Paris', continent: 'Europe' },
  { id: 'jp', name: 'Japan', capital: 'Tokyo', continent: 'Asia' },
  { id: 'ke', name: 'Kenya', capital: 'Nairobi', continent: 'Africa' },
];

type Column = 'capital' | 'continent';

/** A table whose user picks which columns it shows. */
@Component({
  selector: 'nas-example-guide-tables-columns',
  imports: [NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-tables-columns.html',
})
export class NasExampleGuideTablesColumns {
  protected readonly columns: readonly { readonly key: Column; readonly label: string }[] = [
    { key: 'capital', label: 'Capital' },
    { key: 'continent', label: 'Continent' },
  ];
  private readonly hidden = signal<ReadonlySet<Column>>(new Set());

  protected readonly list = tableSource<Country>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: COUNTRIES.slice(start, start + count), total: COUNTRIES.length }),
  });

  protected shows(column: Column): boolean {
    return !this.hidden().has(column);
  }

  protected toggle(column: Column): void {
    this.hidden.update((now) => {
      const next = new Set(now);
      if (!next.delete(column)) next.add(column);
      return next;
    });
  }
}

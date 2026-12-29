import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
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

/** The columns a user can sort and hide. The first column always shows, since it names the row. */
const COLUMNS: readonly { readonly key: Column; readonly label: string }[] = [
  { key: 'capital', label: 'Capital' },
  { key: 'continent', label: 'Continent' },
];

/** A table with a menu in each column header to sort or hide the column, and a Columns menu to show it again. */
@Component({
  selector: 'nas-example-guide-tables-column-menu',
  imports: [NasMenu, NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-tables-column-menu.html',
})
export class NasExampleGuideTablesColumnMenu {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly hidden = signal<ReadonlySet<Column>>(new Set());

  protected readonly list = tableSource<Country>({ key: (row) => row.id, load: localRows(COUNTRIES) });

  protected readonly shown = computed(() => COLUMNS.filter((column) => !this.hidden().has(column.key)));

  /** The Columns menu: a checkbox for each column. */
  protected readonly columnItems = computed((): readonly NasMenuItem[] =>
    COLUMNS.map((column) => ({ id: column.key, label: column.label, mark: 'checkbox', checked: !this.hidden().has(column.key) })),
  );

  /** A header's menu: the two sorts, with the current one checked, then Hide. */
  protected readonly headerItems = computed((): Readonly<Record<Column, readonly NasMenuItem[]>> => {
    const sort = this.list.sort()[0];
    const of = (key: Column): readonly NasMenuItem[] => [
      { id: 'asc', label: 'Sort A to Z', mark: 'radio', checked: sort?.key === key && sort.dir === 'asc' },
      { id: 'desc', label: 'Sort Z to A', mark: 'radio', checked: sort?.key === key && sort.dir === 'desc', separator: true },
      { id: 'hide', label: 'Hide column' },
    ];
    return { capital: of('capital'), continent: of('continent') };
  });

  /** What `aria-sort` says on a header: screen readers hear the direction. */
  protected sortOf(key: Column): 'ascending' | 'descending' | null {
    const sort = this.list.sort()[0];
    return sort?.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : null;
  }

  protected toggle(id: string): void {
    const column = COLUMNS.find((each) => each.key === id)?.key;
    if (!column) return;
    this.hidden.update((now) => {
      const next = new Set(now);
      if (!next.delete(column)) next.add(column);
      return next;
    });
  }

  protected act(key: Column, id: string): void {
    if (id !== 'hide') {
      void this.list.setSort(key, { dir: id === 'asc' ? 'asc' : 'desc' });
      return;
    }
    this.toggle(key);
    // The header that held focus is gone: focus goes to the Columns menu, where the column comes back.
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[data-testid="columns"]')?.focus(), {
      injector: this.injector,
    });
  }
}

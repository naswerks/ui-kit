import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Person {
  readonly id: string;
  readonly name: string;
  readonly team: string;
}

const TEAMS = ['North', 'South', 'East', 'West'] as const;

/** Stands in for your server's list. */
const PEOPLE: readonly Person[] = Array.from({ length: 40 }, (_, i) => ({
  id: `p${i + 1}`,
  name: `Person ${String(i + 1).padStart(2, '0')}`,
  team: TEAMS[i % TEAMS.length]!,
}));

/** A table that sorts by name, keeps its header in view, loads more rows as it scrolls and opens a row. */
@Component({
  selector: 'nas-example-guide-tables-people',
  imports: [NasColumnSort, NasInfiniteScroll, NasStickyHeader, NasTable, NasTableRow, NasTableRowLink, NasTableScroll, NasTableState],
  templateUrl: './guide-tables-people.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideTablesPeople {
  protected readonly list = tableSource<Person>({
    key: (row) => row.id,
    pageSize: 20,
    mode: 'append',
    load: localRows(PEOPLE),
  });
  protected readonly opened = signal('');
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasRowSelect, NasRowSelectAll } from '@naswerks/ui-kit/table/select';

interface Doc {
  readonly id: string;
  readonly name: string;
  readonly shared: boolean;
}

const FILES: readonly Doc[] = ['Budget', 'Floor plan', 'Minutes', 'Roster', 'Logo', 'Price list', 'Handbook', 'Map'].map((name, i) => ({
  id: `f${i + 1}`,
  name,
  shared: i === 2,
}));

/** Rows picked by key across pages, every row shown, or every row the server holds; a row that may not be picked says why. */
@Component({
  selector: 'nas-example-row-select-picks',
  imports: [NasTable, NasRowSelect, NasRowSelectAll],
  templateUrl: './row-select-picks.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleRowSelectPicks {
  protected readonly files = tableSource<Doc>({
    key: (row) => row.id,
    pageSize: 5,
    load: async ({ start, count }) => ({ rows: FILES.slice(start, start + count), total: FILES.length }),
    locked: (row) => (row.shared ? 'Shared with the team: only its owner removes it' : null),
  });
}

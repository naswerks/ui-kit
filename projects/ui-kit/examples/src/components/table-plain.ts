import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Member {
  readonly id: string;
  readonly name: string;
  readonly role: string;
}

const MEMBERS: readonly Member[] = ['Ada Park', 'Ben Ortiz', 'Cleo Varga', 'Dev Lund', 'Eli Moss'].map((name, i) => ({
  id: `m${i + 1}`,
  name,
  role: i === 0 ? 'Owner' : 'Member',
}));

/** A plain list: the page's own table over a source, its state rows in a body of their own. */
@Component({
  selector: 'nas-example-table-plain',
  imports: [NasTable, NasTableState],
  templateUrl: './table-plain.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTablePlain {
  protected readonly members = tableSource<Member>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: MEMBERS.slice(start, start + count), total: MEMBERS.length }),
  });
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';

interface Ticket {
  readonly id: string;
  readonly title: string;
  readonly status: string;
}

const TICKETS: readonly Ticket[] = [
  { id: 't-101', title: 'Printer on the second floor', status: 'Open' },
  { id: 't-102', title: 'New starter needs a desk', status: 'Waiting' },
  { id: 't-103', title: 'Light out in room 4', status: 'Open' },
];

/** A row that opens: a press anywhere on it presses its name, which is its one tab stop; its own button stays its own. */
@Component({
  selector: 'nas-example-table-row-open',
  imports: [NasTable, NasTableRow, NasTableRowLink],
  templateUrl: './table-row-open.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTableRowOpen {
  protected readonly tickets = tableSource<Ticket>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: TICKETS.slice(start, start + count), total: TICKETS.length }),
  });
  protected readonly opened = signal('');
  protected readonly starred = signal<readonly string[]>([]);

  protected star(id: string): void {
    this.starred.update((ids) => (ids.includes(id) ? ids.filter((each) => each !== id) : [...ids, id]));
  }
}

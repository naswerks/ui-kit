import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, tableSource, type NasTableAnswer } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Order {
  readonly id: string;
  readonly item: string;
}

type Answer = 'rows' | 'none' | 'failed' | 'denied';

/** Each state a list can be in, drawn by the same rows: none, failed with Retry, and refused. */
@Component({
  selector: 'nas-example-table-state-kinds',
  imports: [NasTable, NasTableState],
  templateUrl: './table-state-kinds.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTableStateKinds {
  protected readonly answers: readonly Answer[] = ['failed', 'none', 'denied', 'rows'];
  protected readonly answer = signal<Answer>('failed');
  protected readonly orders = tableSource<Order>({
    key: (row) => row.id,
    load: async (): Promise<NasTableAnswer<Order>> => {
      const answer = this.answer();
      if (answer === 'failed') throw new Error('The orders could not be read');
      if (answer === 'denied') return { denied: true };
      const rows =
        answer === 'rows'
          ? [
              { id: 'o1', item: 'Desk lamp' },
              { id: 'o2', item: 'Notebook' },
            ]
          : [];
      return { rows, total: rows.length };
    },
  });

  protected show(answer: Answer): void {
    this.answer.set(answer);
    void this.orders.refresh();
  }
}

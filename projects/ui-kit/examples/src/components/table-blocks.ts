import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

interface Order {
  readonly id: string;
  readonly number: number;
  readonly customer: string;
}

const TOTAL = 100_000;
const CUSTOMERS = ['Ada Park', 'Ben Ortiz', 'Cleo Varga', 'Dev Lund', 'Eli Moss', 'Faye Reyes', 'Gus Holm'];

const order = (number: number): Order => ({ id: `o${number}`, number, customer: CUSTOMERS[number % CUSTOMERS.length]! });

/** Settles after `ms`, as a server's answer would, or fails at once when the request is aborted. */
const wait = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((done, failed) => {
    const timer = setTimeout(done, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        failed(signal.reason);
      },
      { once: true },
    );
  });

/** 100,000 rows on a server, in `blocks` mode: the table is as long as the whole list at once, and reads a hundred rows where the user scrolls to. */
@Component({
  selector: 'nas-example-table-blocks',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasColumnSort, NasTableRow, NasTableState, NasVirtualRows],
  templateUrl: './table-blocks.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTableBlocks {
  protected readonly requests = signal(0);

  protected readonly orders = tableSource<Order>({
    key: (row) => row.id,
    mode: 'blocks',
    pageSize: 100,
    load: async ({ start, count, sort, signal }) => {
      this.requests.update((n) => n + 1);
      await wait(50, signal);
      const descending = sort[0]?.dir === 'desc';
      const length = Math.max(0, Math.min(count, TOTAL - start));
      const rows = Array.from({ length }, (_, i) => order(descending ? TOTAL - start - i : start + i + 1));
      return { rows, total: TOTAL };
    },
  });
}

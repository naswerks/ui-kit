import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';
import { NasRowSelect } from '@naswerks/ui-kit/table/select';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { serverDelay } from './table-data';

/** An entry of the list: its number in the server's own order, and what is made up from it. */
interface Entry {
  readonly id: string;
  readonly n: number;
  readonly name: string;
  readonly status: string;
}

const STATUSES = ['Open', 'Waiting', 'Done'];
const entry = (n: number): Entry => ({ id: `e${n}`, n, name: `Entry ${String(n).padStart(7, '0')}`, status: STATUSES[n % 3]! });

/**
 * A list a person scrolls anywhere in at once, in `blocks` mode: `?rows=` entries on a server that holds them all (100,000 unless
 * said; a million passes the height a browser allows), read a hundred at a time as they come on screen and never held all at once.
 * The server sorts by number and filters by status. `?delay=` is how long it takes to answer (50 ms), `?max=` the most pages kept,
 * `?wait=` how long a fast scroll is waited out. "Fail the next read" makes the next request fail, once.
 */
@Component({
  selector: 'demo-table-anywhere-page',
  imports: [
    NasTable,
    NasTableScroll,
    NasStickyHeader,
    NasColumnSort,
    NasTableRow,
    NasTableRowLink,
    NasRowSelect,
    NasTableState,
    NasVirtualRows,
  ],
  templateUrl: './table-anywhere-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableAnywherePage {
  private readonly asked = inject(ActivatedRoute).snapshot.queryParamMap;
  private readonly count = Number(this.asked.get('rows') ?? 100_000);
  private readonly delay = Number(this.asked.get('delay') ?? 50);
  private failing = false;

  protected readonly statuses = STATUSES;
  /** How many requests the server has had. */
  protected readonly read = signal(0);
  protected readonly opened = signal('');

  protected readonly list = tableSource<Entry, string, string>({
    key: (row) => row.id,
    pageSize: 100,
    mode: 'blocks',
    filter: '',
    ...(this.asked.has('max') ? { maxBlocks: Number(this.asked.get('max')) } : {}),
    ...(this.asked.has('wait') ? { loadDelay: Number(this.asked.get('wait')) } : {}),
    load: async ({ start, count, sort, filter, signal }) => {
      this.read.update((n) => n + 1);
      const fails = this.failing;
      this.failing = false;
      await serverDelay(signal, this.delay);
      if (fails) throw new Error('The entries could not be read');
      // Every third entry has a status: the ones of one status are the numbers a third of the way apart from its first.
      const kind = STATUSES.indexOf(filter);
      const first = kind < 0 ? 1 : kind === 0 ? 3 : kind;
      const step = kind < 0 ? 1 : 3;
      const total = first > this.count ? 0 : Math.floor((this.count - first) / step) + 1;
      const down = sort[0]?.key === 'n' && sort[0].dir === 'desc';
      const rows = Array.from({ length: Math.max(0, Math.min(count, total - start)) }, (_, i) => {
        const at = down ? total - 1 - (start + i) : start + i;
        return entry(first + at * step);
      });
      return { rows, total };
    },
  });

  protected failNext(): void {
    this.failing = true;
  }

  protected status(value: string): void {
    void this.list.setFilter(value);
  }

  /** The header's box: every entry the server holds under the filter, or none. */
  protected every(): void {
    if (this.list.selection().matching) this.list.clearSelection();
    else this.list.selectMatching();
  }
}

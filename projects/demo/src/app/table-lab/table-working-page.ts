import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { NasConfirm, NasSidePanel, NasToast } from '@naswerks/ui-kit';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasContextMenu, NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasTable, tableSource, type NasTableTargets } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { NasRowSelect, NasRowSelectAll } from '@naswerks/ui-kit/table/select';
import { NasColumnFilter, NasFilterChips, setColumnFilter, type NasColumnFilters } from '@naswerks/ui-kit/table/filters';
import { demoRecords, serverDelay, sortRows, type DemoRecord } from './table-data';

/** The records the working list holds: a star a person sets is kept here, as a server would keep it. */
const RECORDS = demoRecords(5000);
const starred = new Set(RECORDS.filter((r) => r.starred).map((r) => r.id));

/**
 * A working list: the plain list's 5,000 records with a box on each row, "Select all 5,000", a bar of acts for the picked rows, a
 * star and a menu on each row, the same menu on a right-click, a search, filters by column shown as removable chips, and a
 * description that wraps. A row opens in a side panel; its Delete asks a confirmation over the panel, and the toast it leaves
 * shows over both and opens the row again when pressed.
 */
@Component({
  selector: 'demo-table-working-page',
  imports: [
    NasTable,
    NasTableScroll,
    NasStickyHeader,
    NasColumnSort,
    NasTableRow,
    NasTableRowLink,
    NasTableState,
    NasInfiniteScroll,
    NasVirtualRows,
    NasRowSelect,
    NasRowSelectAll,
    NasColumnFilter,
    NasFilterChips,
    NasMenu,
    NasContextMenu,
    NasSidePanel,
  ],
  templateUrl: './table-working-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableWorkingPage {
  private readonly confirm = inject(NasConfirm);
  private readonly toast = inject(NasToast);
  private readonly panel = viewChild.required<NasSidePanel>('panel');

  protected readonly open = signal<DemoRecord | null>(null);
  protected readonly done = signal('');
  protected readonly labels = { q: 'Search', status: 'Status', team: 'Team' };
  protected readonly items: readonly NasMenuItem[] = [
    { id: 'open', label: 'Open', icon: 'next' },
    { id: 'star', label: 'Star or unstar' },
    { id: 'archive', label: 'Archive' },
    { id: 'delete', label: 'Delete', danger: true },
  ];

  protected readonly list = tableSource<DemoRecord, string, NasColumnFilters>({
    key: (row) => row.id,
    pageSize: 25,
    maxCount: 100,
    mode: 'append',
    filter: {},
    load: async ({ start, count, sort, filter, signal }) => {
      await serverDelay(signal);
      const q = String(filter['q'] ?? '').toLowerCase();
      const kept = RECORDS.filter(
        (r) =>
          (!q || r.name.toLowerCase().includes(q) || r.owner.toLowerCase().includes(q)) &&
          (!filter['status'] || r.status === filter['status']) &&
          (!filter['team'] || r.team === filter['team']),
      ).map((r) => ({ ...r, starred: starred.has(r.id) }));
      const rows = sortRows(kept, sort);
      return { rows: rows.slice(start, start + count), total: rows.length };
    },
    loadRow: async (key, signal) => {
      await serverDelay(signal, 50);
      const row = RECORDS.find((r) => r.id === key);
      return row ? { ...row, starred: starred.has(row.id) } : null;
    },
  });

  protected search(value: string): void {
    void setColumnFilter(this.list, 'q', value);
  }

  protected star(row: DemoRecord): void {
    if (starred.has(row.id)) starred.delete(row.id);
    else starred.add(row.id);
    void this.list.refreshRow(row.id);
  }

  protected show(row: DemoRecord): void {
    this.open.set(row);
    this.panel().show();
  }

  /** A menu item on one row, or on the selection when the row is in it. */
  protected act(id: string, row: DemoRecord): void {
    if (id === 'open') this.show(row);
    else if (id === 'star') this.star(row);
    else this.actOn(id, this.list.targetsOf(row.id));
  }

  /** An act on the picked rows. */
  protected actOnPicked(id: string): void {
    const selection = this.list.selection();
    this.actOn(id, { keys: [...selection.keys], matching: selection.matching, except: [...selection.except] });
  }

  private actOn(id: string, targets: NasTableTargets<string>): void {
    const count = targets.matching ? (this.list.selectedCount() ?? 0) : targets.keys.length;
    const words = `${id === 'delete' ? 'Deleted' : 'Archived'} ${count} ${count === 1 ? 'record' : 'records'}`;
    this.done.set(words);
    this.toast.show({ message: words, kind: 'success' });
  }

  /** Delete from the side panel: a confirmation over the panel, then a toast over both that opens the row again when pressed. */
  protected async remove(): Promise<void> {
    const row = this.open();
    if (!row) return;
    const outcome = await this.confirm.ask({
      heading: 'Delete the record',
      context: row.name,
      body: 'This cannot be undone.',
      act: 'Delete',
      danger: true,
      run: () => serverDelay(new AbortController().signal, 200).then(() => true),
    });
    if (!outcome.confirmed) return;
    this.toast.show({ message: `${row.name} deleted`, kind: 'success', press: () => this.show(row), testId: 'deleted-toast' });
  }
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NasGlyph } from '@naswerks/ui-kit';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { groupRows } from '@naswerks/ui-kit/table/tree';
import { serverDelay } from './table-data';

interface Permission {
  readonly id: string;
  readonly name: string;
  readonly code: string;
  readonly area: string;
}

const AREAS = ['Billing', 'Catalogue', 'Customers', 'Orders', 'Reports', 'Shipping', 'Staff', 'Stores'];
const ACTS = [
  'View',
  'Create',
  'Edit',
  'Remove',
  'Export',
  'Approve',
  'Archive',
  'Restore',
  'Assign',
  'Comment',
  'Print',
  'Share',
  'Lock',
  'Unlock',
  'Audit',
];
const PERMISSIONS: readonly Permission[] = AREAS.flatMap((area, a) =>
  ACTS.map((act, i) => ({
    id: `${a}-${i}`,
    name: `${act} ${area.toLowerCase()}`,
    code: `${area.slice(0, 3).toUpperCase()}.${i + 1}`,
    area,
  })),
);

/**
 * A permission table: 120 permissions in 8 groups, six roles with three boxes each under a two-row header, the permission and its
 * code pinned at the start. A search keeps each group's heading over its rows; each box's name says its permission, its role and
 * its right. `?dir=rtl` draws the page right to left, its pinned columns at the right.
 */
@Component({
  selector: 'demo-table-permissions-page',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasColumnPin, NasTableState, NasGlyph],
  templateUrl: './table-permissions-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablePermissionsPage {
  protected readonly rtl = inject(ActivatedRoute).snapshot.queryParamMap.get('dir') === 'rtl';
  protected readonly roles = ['Owner', 'Admin', 'Manager', 'Editor', 'Viewer', 'Guest'];
  protected readonly rights = ['Read', 'Write', 'Share'];
  private readonly granted = signal<ReadonlySet<string>>(
    new Set(PERMISSIONS.flatMap((p, i) => (i % 4 === 0 ? [`${p.id}:Owner:Read`, `${p.id}:Admin:Write`] : [`${p.id}:Owner:Read`]))),
  );

  protected readonly list = tableSource<Permission, string, string>({
    key: (row) => row.id,
    pageSize: 120,
    filter: '',
    load: async ({ start, count, filter, signal }) => {
      await serverDelay(signal, 100);
      const q = filter.trim().toLowerCase();
      const kept = PERMISSIONS.filter((p) => !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q));
      return { rows: kept.slice(start, start + count), total: kept.length };
    },
  });
  protected readonly grouped = groupRows(() => this.list.rows(), { by: (row) => [row.area], key: (row) => row.id });

  protected has(permission: string, role: string, right: string): boolean {
    return this.granted().has(`${permission}:${role}:${right}`);
  }

  protected toggle(permission: string, role: string, right: string): void {
    const key = `${permission}:${role}:${right}`;
    this.granted.update((now) => {
      const next = new Set(now);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  protected search(value: string): void {
    void this.list.setFilter(value);
  }
}

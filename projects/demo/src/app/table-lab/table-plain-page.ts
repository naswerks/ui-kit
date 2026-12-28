import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { PlainList } from './plain-list';
import type { DemoRecord } from './table-data';

/**
 * A plain list: 5,000 records, 25 at a time, appended as the end comes near and drawn as virtual rows, its source kept by the
 * application (`PlainList`). Page 4 fails the first time it is asked for; "Push a refresh" (or a `demo-push` event on the document, as a server's push) refreshes the list.
 * `?window=all` draws every loaded row, the virtual rows' control.
 */
@Component({
  selector: 'demo-table-plain-page',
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
  ],
  templateUrl: './table-plain-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TablePlainPage {
  protected readonly all = inject(ActivatedRoute).snapshot.queryParamMap.get('window') === 'all';
  protected readonly opened = signal('');
  protected readonly list = inject(PlainList).list;

  constructor() {
    const doc = inject(DOCUMENT);
    const push = (): void => void this.list.refresh();
    doc.addEventListener('demo-push', push);
    inject(DestroyRef).onDestroy(() => doc.removeEventListener('demo-push', push));
  }

  protected push(): void {
    void this.list.refresh();
  }

  protected open(event: Event, row: DemoRecord): void {
    event.preventDefault();
    this.opened.set(row.name);
  }
}

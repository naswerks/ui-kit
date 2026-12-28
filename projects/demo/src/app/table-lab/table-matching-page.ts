import { CdkDrag, CdkDragHandle, CdkDropList, moveItemInArray, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NasPagination } from '@naswerks/ui-kit';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { serverDelay } from './table-data';

/** A match to finish: where an incoming entry belongs, four levels deep, each level's choices decided by the level above it. */
interface Match {
  readonly id: string;
  readonly entry: string;
  readonly region: string | null;
  readonly country: string | null;
  readonly city: string | null;
  readonly site: string | null;
  readonly score: number;
  readonly approved: boolean;
  /** Its place in the server's list, which the server moves. */
  order: number;
}

type Level = 'region' | 'country' | 'city' | 'site';

const PLACES: Record<string, Record<string, Record<string, string[]>>> = {
  Europe: { France: { Marseille: ['Dock 1', 'Dock 2'], Lyon: ['Yard A', 'Yard B'] }, Spain: { Bilbao: ['Gate 3', 'Gate 4'] } },
  Americas: { Canada: { Toronto: ['Store 5', 'Store 6'], Halifax: ['Depot 7'] }, Brazil: { Recife: ['Bay 8', 'Bay 9'] } },
  Asia: { Japan: { Osaka: ['Hall 10', 'Hall 11'] }, India: { Pune: ['Shed 12'], Chennai: ['Shed 13', 'Shed 14'] } },
  Africa: { Kenya: { Mombasa: ['Pier 15'], Nairobi: ['Pier 16', 'Pier 17'] }, Ghana: { Accra: ['Wharf 18'] } },
};

const option = (value: string): NasOption<string> => ({ value, label: value });

/** The server's matches: 300 entries, each with a score that a refresh moves, so the list's order changes under a person. */
const SERVER: Match[] = Array.from({ length: 300 }, (_, i) => ({
  id: `m${i + 1}`,
  entry: `Entry ${String(i + 1).padStart(3, '0')}`,
  region: i % 5 === 0 ? 'Europe' : null,
  country: null,
  city: null,
  site: null,
  score: (i * 37) % 100,
  approved: false,
  order: i,
}));

/**
 * A matching table: 300 entries, 50 a page, each with four searchable selects where each decides the next one's choices, a
 * confidence in three levels, an approve box, and a handle to drag a row into a new place. While focus is in the table the
 * source is paused, so a refresh pushed meanwhile (a `demo-push` event on the document, as a server's push) waits until the
 * person leaves the table and runs once: a re-score that moved the rows under a person typing would take their focus.
 */
@Component({
  selector: 'demo-table-matching-page',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableState, NasSelect, NasPagination, CdkDropList, CdkDrag, CdkDragHandle],
  templateUrl: './table-matching-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableMatchingPage {
  protected readonly regions = Object.keys(PLACES).map(option);
  protected readonly held = signal(false);
  private readonly table = viewChild.required<ElementRef<HTMLElement>>('matches');
  private readonly doc = inject(DOCUMENT);

  protected readonly list = tableSource<Match>({
    key: (row) => row.id,
    pageSize: 50,
    sort: [{ key: 'order', dir: 'asc' }],
    load: async ({ start, count, signal }) => {
      await serverDelay(signal, 120);
      const rows = [...SERVER].sort((a, b) => a.order - b.order || b.score - a.score);
      return { rows: rows.slice(start, start + count).map((row) => ({ ...row })), total: rows.length };
    },
  });

  constructor() {
    const doc = this.doc;
    const push = (): void => {
      // Fifty newer matches went to the top on the server; the page hears it as a refresh, and its rows move to the next page.
      for (const row of SERVER) row.order = (row.order + 50) % 300;
      void this.list.refresh();
    };
    doc.addEventListener('demo-push', push);
    inject(DestroyRef).onDestroy(() => doc.removeEventListener('demo-push', push));
  }

  /** The choices one level offers, from the row's level above it. */
  protected choices(row: Match, level: Level): NasOption<string>[] {
    if (level === 'region') return this.regions;
    if (level === 'country') return row.region ? Object.keys(PLACES[row.region] ?? {}).map(option) : [];
    if (level === 'city') return row.region && row.country ? Object.keys(PLACES[row.region]?.[row.country] ?? {}).map(option) : [];
    return row.region && row.country && row.city ? (PLACES[row.region]?.[row.country]?.[row.city] ?? []).map(option) : [];
  }

  /** A person picked a level: the levels below it empty, and the row saved; no answer applies while the save is out. */
  protected pick(row: Match, level: Level, value: string | null): void {
    const order: Level[] = ['region', 'country', 'city', 'site'];
    const cleared = Object.fromEntries(order.slice(order.indexOf(level) + 1).map((below) => [below, null]));
    this.save({ ...row, ...cleared, [level]: value });
  }

  protected approve(row: Match, approved: boolean): void {
    this.save({ ...row, approved });
  }

  protected confidence(score: number): 'High' | 'Medium' | 'Low' {
    return score >= 70 ? 'High' : score >= 40 ? 'Medium' : 'Low';
  }

  /** Focus came into the table: hold every refresh until it leaves. */
  protected entered(): void {
    if (this.held()) return;
    this.held.set(true);
    this.list.pause();
  }

  /**
   * Focus left the table (not just a cell): the held refresh runs once. Decided once focus has settled: a picker that closes hands
   * focus to nothing for an instant and then back to its trigger, and that instant is not the person leaving.
   */
  protected left(): void {
    setTimeout(() => {
      const now = this.doc.activeElement;
      if (now && this.table().nativeElement.contains(now)) return;
      // A picker's list drawn outside the table: focus in it is still the person's work in a cell.
      if (now?.closest('[data-part="list-search-panel"], [role="listbox"], [role="menu"], [role="dialog"]')) return;
      if (!this.held()) return;
      this.held.set(false);
      this.list.resume();
    });
  }

  protected drop(event: CdkDragDrop<Match[]>): void {
    const rows = [...this.list.rows()];
    moveItemInArray(rows, event.previousIndex, event.currentIndex);
    const first = this.list.start();
    void this.list
      .saving(
        serverDelay(new AbortController().signal, 80).then(() => {
          rows.forEach((row, i) => {
            const held = SERVER.find((m) => m.id === row.id);
            if (held) held.order = first + i;
          });
        }),
      )
      .then(() => this.list.refresh());
  }

  private save(row: Match): void {
    this.list.setRow(row);
    void this.list.saving(
      serverDelay(new AbortController().signal, 80).then(() => {
        const at = SERVER.findIndex((m) => m.id === row.id);
        if (at >= 0) SERVER[at] = { ...row, order: SERVER[at]!.order, score: SERVER[at]!.score };
      }),
    );
  }
}

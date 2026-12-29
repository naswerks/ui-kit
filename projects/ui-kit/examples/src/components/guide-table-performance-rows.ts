import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

interface Person {
  readonly id: string;
  readonly name: string;
  readonly amount: number;
}

const FIRST = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Faye', 'Gus', 'Hana', 'Ivo', 'Juno', 'Kai', 'Lia', 'Max', 'Nia', 'Otto', 'Pia'];
const LAST = ['Park', 'Ortiz', 'Varga', 'Lund', 'Moss', 'Reyes', 'Holm', 'Tan', 'Weber', 'Shaw', 'Novak', 'Quinn'];

/** Numbers that look random and are the same on every run, each from 0 up to 1. */
function numbersFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** `count` people with made-up names and amounts, the same on every run. */
function people(count: number): Person[] {
  const next = numbersFrom(7);
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `${FIRST[Math.floor(next() * FIRST.length) % FIRST.length]!} ${LAST[Math.floor(next() * LAST.length) % LAST.length]!} ${Math.floor(next() * 1e6)}`,
    amount: Math.round(next() * 1e7) / 100,
  }));
}

/** Up to a million rows in an array, sorted and filtered in the browser. It shows how long the last sort or filter took on this machine. */
@Component({
  selector: 'nas-example-guide-table-performance-rows',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasColumnSort, NasTableRow, NasVirtualRows],
  templateUrl: './guide-table-performance-rows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideTablePerformanceRows {
  protected readonly sizes = [
    { count: 5000, label: '5,000 rows' },
    { count: 100_000, label: '100,000 rows' },
    { count: 1_000_000, label: '1,000,000 rows' },
  ];
  protected readonly size = signal(5000);
  /** How long the last sort or filter took, in milliseconds: nothing until the user asks for one. */
  protected readonly took = signal<number | null>(null);
  private asked = false;

  // A million rows are made when the user asks for them, never as the page loads.
  private rows: readonly Person[] = people(5000);
  private readonly read = localRows<Person, string | null>(() => this.rows, {
    filter: (row, text) => row.name.toLowerCase().includes(text),
  });

  protected readonly list = tableSource<Person, string, string | null>({
    key: (row) => row.id,
    pageSize: 1_000_000,
    filter: null,
    load: async (request) => {
      const start = performance.now();
      const answer = await this.read(request);
      // The first request is the page's own. Every later one is a sort, a filter or another count of rows.
      if (this.asked) this.took.set(Math.round(performance.now() - start));
      this.asked = true;
      return answer;
    },
  });

  protected resize(count: number): void {
    this.rows = people(count);
    this.size.set(count);
    void this.list.refresh();
  }

  protected search(text: string): void {
    void this.list.setFilter(text.trim().toLowerCase() || null);
  }
}

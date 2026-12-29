import {
  DestroyRef,
  Directive,
  ElementRef,
  PendingTasks,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import type { NasTableSource } from './table-source';

/** A list of rows drawn in place of the source's own, such as grouped rows: how long it is, and where a row stands in it. */
export interface NasTableList<K = unknown> {
  /** How many rows the list has, or null to use the source's total. */
  count(): number | null;
  /** The place of a row in the list, counted from 0, -1 if it has none, or null to ask the source. */
  indexOf(key: K): number | null;
}

/**
 * Connects your own HTML table to a table source.
 *
 * The first table over a source loads it.
 */
@Directive({
  selector: 'table[nasTable]',
  exportAs: 'nasTable',
  host: {
    'data-part': 'table',
    '[attr.aria-busy]': 'busy() || null',
    '[attr.aria-rowcount]': 'rowCount()',
  },
})
export class NasTable<Row = unknown, K = unknown, F = unknown> {
  /** The table source. */
  readonly nasTable = input.required<NasTableSource<Row, K, F>>();

  private readonly host = inject<ElementRef<HTMLTableElement>>(ElementRef).nativeElement;
  private readonly windowedBy = signal(0);
  private readonly listed = signal<NasTableList<K> | null>(null);
  private readonly headerRowsHeld = signal(1);

  /** The number of header rows. */
  readonly headerRows = this.headerRowsHeld.asReadonly();
  /** Whether only some of the rows are on the page. */
  readonly windowed = computed(() => {
    const source = this.nasTable();
    return this.windowedBy() > 0 || (source.mode === 'append' && source.tail() !== 'end');
  });

  protected readonly busy = computed(() => {
    const source = this.nasTable();
    return source.state() === 'loading' || source.refreshing();
  });

  protected readonly rowCount = computed(() => {
    if (!this.windowed()) return null;
    const total = this.listed()?.count() ?? this.nasTable().total();
    return total === null ? -1 : total + this.headerRows();
  });

  constructor() {
    effect(() => {
      const source = this.nasTable();
      untracked(() => source.attach());
    });
    // While the list loads the application is not yet stable: a server render waits for the first rows, and so does a test.
    const tasks = inject(PendingTasks);
    let done: (() => void) | null = null;
    effect(() => {
      const source = this.nasTable();
      const loading = source.state() === 'loading' || source.refreshing() || source.tail() === 'loading';
      if (loading && !done) done = tasks.add();
      else if (!loading && done) {
        done();
        done = null;
      }
    });
    inject(DestroyRef).onDestroy(() => done?.());
    afterNextRender(() => this.headerRowsHeld.set(Math.max(1, this.host.tHead?.rows.length ?? 1)));
  }

  /** Returns the `aria-rowindex` of a row, or null. */
  rowIndexOf(key: K): number | null {
    if (!this.windowed()) return null;
    const at = this.listed()?.indexOf(key) ?? this.nasTable().indexOf(key);
    return at < 0 ? null : at + this.headerRows() + 1;
  }

  /** Tells the table that only some of its rows are on the page. Pass `list` when the rows drawn are not the source's own. */
  drawsWindow(list?: NasTableList<K>): () => void {
    this.windowedBy.update((n) => n + 1);
    if (list) this.listed.set(list);
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.windowedBy.update((n) => n - 1);
      if (list && this.listed() === list) this.listed.set(null);
    };
  }
}

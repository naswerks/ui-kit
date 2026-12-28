import { ChangeDetectionStrategy, Component, ElementRef, afterEveryRender, computed, inject, input, signal } from '@angular/core';
import { NasAlertBanner } from '@naswerks/ui-kit/alert-banner';
import { testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTable } from '@naswerks/ui-kit/table/source';

/** A placeholder cell's look, by the header cell above it, and how many columns it spans. */
interface Cell {
  readonly classes: string;
  readonly span: number;
}

/**
 * Shows loading, empty, error and no-access messages inside a table.
 *
 * In append mode, the next page's loading row and its error with Retry. When something else could not be read (a
 * page, a refresh, a row, a row's children) the rows already shown stay, and one row says it, with Retry, at the foot of whatever
 * scrolls them. A part on the page's own `<tbody>`, never an element of its own, so a page rendered on a server keeps its table whole.
 */
@Component({
  selector: 'tbody[nasTableState]',
  imports: [NasAlertBanner],
  templateUrl: './table-state.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-part': 'table-state', '[attr.data-state]': 'arm()' },
})
export class NasTableState {
  /** How many placeholder rows to show while loading. @default 3 */
  readonly placeholders = input(3);
  /** The message for an empty table. @default null */
  readonly empty = input<string | null>(null);
  /** The test ID. The messages are `{id}-error`, `{id}-more` and `{id}-kept`, and their Retry buttons end in `-retry`. @default null */
  readonly testId = input<string | null>(null);

  private readonly table = inject(NasTable);
  private readonly host = inject<ElementRef<HTMLTableSectionElement>>(ElementRef).nativeElement;
  protected readonly words = injectWords('table', {
    loading: 'Loading rows',
    empty: 'No rows',
    failed: 'Could not load rows',
    keptFailed: 'Some rows could not be loaded',
    retry: 'Retry',
    denied: "You don't have access to these rows",
    loadingMore: 'Loading more rows',
    moreFailed: 'Could not load more rows',
  });
  private readonly cellsHeld = signal<readonly Cell[]>([{ classes: '', span: 1 }]);

  protected readonly source = computed(() => this.table.nasTable());
  protected readonly arm = computed(() => {
    const state = this.source().state();
    return state === 'ready' ? null : state;
  });
  protected readonly tail = computed(() => {
    const tail = this.source().tail();
    return this.source().state() === 'ready' && (tail === 'loading' || tail === 'error') ? tail : null;
  });
  /** Something could not be read while the rows stay. The next page's own row comes first: its Retry asks for all that failed. */
  protected readonly kept = computed(() => {
    const state = this.source().state();
    return (state === 'ready' || state === 'empty') && this.source().failed() && this.tail() !== 'error';
  });
  protected readonly rows = computed(() => Array.from({ length: Math.max(1, this.placeholders()) }, (_, i) => i));
  protected readonly cells = this.cellsHeld.asReadonly();
  protected readonly columns = computed(() => this.cells().reduce((sum, cell) => sum + cell.span, 0));
  protected readonly errorId = computed(() => testIdOf(this.testId(), 'error'));
  protected readonly moreId = computed(() => testIdOf(this.testId(), 'more'));
  protected readonly keptId = computed(() => testIdOf(this.testId(), 'kept'));

  constructor() {
    // The header's last row gives each placeholder cell its classes, so a column the page hides at a width hides here too. Read after
    // every render, since the page may show or hide a column at any time.
    afterEveryRender(() => {
      const head = this.host.closest('table')?.tHead;
      if (!head || head.rows.length === 0) return;
      const first = [...head.rows[0]!.cells].reduce((sum, cell) => sum + cell.colSpan, 0);
      const last = [...head.rows[head.rows.length - 1]!.cells];
      const lastSpan = last.reduce((sum, cell) => sum + cell.colSpan, 0);
      const cells: Cell[] =
        lastSpan === first
          ? last.map((cell) => ({ classes: cell.className, span: cell.colSpan }))
          : Array.from({ length: first }, () => ({ classes: '', span: 1 }));
      const held = this.cellsHeld();
      if (held.length !== cells.length || held.some((cell, i) => cell.classes !== cells[i]!.classes || cell.span !== cells[i]!.span))
        this.cellsHeld.set(cells);
    });
  }

  /** Asks again, and holds focus in these rows: the button that had it goes with its row. */
  protected retry(): void {
    if (this.host.contains(this.host.ownerDocument.activeElement)) {
      this.host.tabIndex = -1;
      this.host.focus({ preventScroll: true });
    }
    void this.source().retry();
  }
}

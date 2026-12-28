import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NasGlyph, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTable } from '@naswerks/ui-kit/table/source';

/**
 * Sorts the table when the user clicks the column header.
 *
 * Its label becomes the inside of one button:
 * a press sorts ascending, then descending, then not at all; Shift with the press adds the column as the next key, its place shown
 * beside the arrow. With no sort, no arrow. The header carries `aria-sort` while its column sorts first.
 */
@Component({
  selector: 'th[nasColumnSort]',
  imports: [NasGlyph],
  templateUrl: './column-sort.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'data-part': 'column-sort', '[attr.aria-sort]': 'ariaSort()' },
})
export class NasColumnSort {
  /** The key to sort by, as your `load` function expects it. */
  readonly nasColumnSort = input.required<string>();

  private readonly table = inject(NasTable);
  private readonly words = injectWords('table', {
    sorted: (dir, place, of) => {
      const way = dir === 'asc' ? 'ascending' : 'descending';
      return of > 1 ? `Sorted ${way}, ${place} of ${of}` : `Sorted ${way}`;
    },
  });

  private readonly keys = computed(() => this.table.nasTable().sort());
  private readonly at = computed(() => this.keys().findIndex((key) => key.key === this.nasColumnSort()));
  protected readonly dir = computed(() => this.keys()[this.at()]?.dir ?? null);
  /** The column's place among several sorted columns, from 1; `null` when it does not sort or sorts alone. */
  protected readonly place = computed(() => (this.at() >= 0 && this.keys().length > 1 ? this.at() + 1 : null));
  protected readonly ariaSort = computed(() => (this.at() === 0 ? (this.dir() === 'asc' ? 'ascending' : 'descending') : null));
  protected readonly description = computed(() => {
    const dir = this.dir();
    return dir ? this.words.sorted(dir, this.at() + 1, this.keys().length) : null;
  });

  /** Whether Space went down with Shift: its click comes as the key goes up, and not every browser says Shift in it. */
  private shiftSpace = false;

  protected clicked(event: MouseEvent): void {
    const add = event.shiftKey || this.shiftSpace;
    this.shiftSpace = false;
    this.sortBy(add);
  }

  /** Shift with Enter or Space adds the column from the keyboard, as Shift with a press does. */
  protected keydown(event: KeyboardEvent): void {
    this.shiftSpace = event.shiftKey && event.key === ' ';
    if (event.shiftKey && event.key === 'Enter') {
      event.preventDefault();
      this.sortBy(true);
    }
  }

  /** Focus that leaves with Space still down takes the press with it. */
  protected left(): void {
    this.shiftSpace = false;
  }

  private sortBy(add: boolean): void {
    void this.table.nasTable().setSort(this.nasColumnSort(), { add });
  }
}

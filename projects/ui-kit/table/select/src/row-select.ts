import { Directive, ElementRef, HostAttributeToken, computed, inject, input } from '@angular/core';
import { ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTable } from '@naswerks/ui-kit/table/source';

/**
 * A checkbox that selects a row.
 *
 * A row the source's
 * `locked` gives a reason for keeps its box unticked and `aria-disabled`, the reason its description; it still takes focus, so the
 * reason reaches a keyboard. Its name is the page's: say which row it picks (`Select Ada Park`).
 */
@Directive({
  selector: 'input[type="checkbox"][nasRowSelect]',
  host: {
    'data-part': 'row-select',
    '[checked]': 'checked()',
    '[attr.aria-disabled]': "lock() ? 'true' : null",
    '[attr.aria-description]': 'lock()',
    '(change)': 'onChange()',
    '(click)': 'onClick($event)',
  },
})
export class NasRowSelect<K = unknown> {
  /** The row's key. */
  readonly nasRowSelect = input.required<K>();

  private readonly box = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly table = inject(NasTable) as NasTable<unknown, K, unknown>;

  protected readonly checked = computed(() => this.table.nasTable().isSelected(this.nasRowSelect()));
  protected readonly lock = computed(() => this.table.nasTable().lockOf(this.nasRowSelect()));

  /** A locked box refuses the tick; it never changes. */
  protected onClick(event: MouseEvent): void {
    if (this.lock() !== null) event.preventDefault();
  }

  protected onChange(): void {
    this.table.nasTable().select(this.nasRowSelect(), this.box.checked);
    this.box.checked = this.checked();
  }
}

/**
 * A checkbox that selects every loaded row, except locked ones.
 *
 * Picking every row the server holds is a page's own button calling
 * `selectMatching()`. Named by the kit's words unless the page names it.
 */
@Directive({
  selector: 'input[type="checkbox"][nasRowSelectAll]',
  host: {
    'data-part': 'row-select-all',
    '[checked]': 'all()',
    '[indeterminate]': 'some()',
    '[attr.aria-label]': 'label',
    '(change)': 'onChange()',
  },
})
export class NasRowSelectAll {
  private readonly box = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly table = inject(NasTable);
  protected readonly label =
    inject(new HostAttributeToken('aria-label'), { optional: true }) ??
    injectWords('table', { selectAll: 'Select every row shown' }).selectAll;

  private readonly pickable = computed(() => {
    const source = this.table.nasTable();
    return source
      .rows()
      .map((row) => source.keyFor(row))
      .filter((key) => source.lockOf(key) === null);
  });
  private readonly picked = computed(() => {
    const source = this.table.nasTable();
    source.selection();
    return this.pickable().filter((key) => source.isSelected(key)).length;
  });
  protected readonly all = computed(() => this.pickable().length > 0 && this.picked() === this.pickable().length);
  protected readonly some = computed(() => this.picked() > 0 && !this.all());

  protected onChange(): void {
    this.table.nasTable().selectLoaded(!this.all());
    // The box shows the selection after a press, whatever the press did to the box.
    this.box.checked = this.all();
    this.box.indeterminate = this.some();
  }
}

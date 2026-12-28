import { DestroyRef, Directive, ElementRef, afterEveryRender, computed, inject, signal } from '@angular/core';

/** Where each of a row's first five cells stands from the start edge, as its header cell measured it. */
const OFFSETS = [
  'var(--nas-pin-0, 0px)',
  'var(--nas-pin-1, 0px)',
  'var(--nas-pin-2, 0px)',
  'var(--nas-pin-3, 0px)',
  'var(--nas-pin-4, 0px)',
];

/**
 * Keeps a column in place while the table scrolls sideways. Add it to every cell in the column. Only works in the first five columns.
 *
 * The header cell measures how far its column sits from the start edge and every cell of the column stands there, so the
 * page's own widths (`table-fixed` and widths summing to 100) are kept, and a column before it may be resized, hidden or shown. In
 * print it is an ordinary cell.
 */
@Directive({
  selector: '[nasColumnPin]',
  host: {
    'data-pinned': '',
    class: 'sticky z-[1] bg-[var(--nas-pin-ground,var(--color-base-100))] print:static',
    '[style.inset-inline-start]': 'offset()',
  },
})
export class NasColumnPin {
  private readonly cell = inject<ElementRef<HTMLTableCellElement>>(ElementRef).nativeElement;
  private readonly at = signal<number | null>(null);

  protected readonly offset = computed(() => {
    const at = this.at();
    return at === null ? null : (OFFSETS[at] ?? null);
  });

  constructor() {
    let observer: ResizeObserver | null = null;
    let measured: readonly HTMLElement[] | null = null;
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
    // The column's place in its row, read after every render: the page may hide or show the column before it at any time.
    afterEveryRender(() => {
      const at = this.cell.cellIndex;
      this.at.set(at);
      if (this.cell.localName !== 'th') return;
      const table = this.cell.closest('table');
      const view = this.cell.ownerDocument.defaultView;
      if (!table || !view) return;
      const before = [...(this.cell.parentElement?.children ?? [])].slice(0, at) as HTMLElement[];
      if (measured?.length === before.length && before.every((cell, i) => cell === measured![i])) return;
      measured = before;
      const place = (): void => table.style.setProperty(`--nas-pin-${at}`, `${before.reduce((sum, cell) => sum + cell.offsetWidth, 0)}px`);
      observer?.disconnect();
      observer = view.ResizeObserver ? new view.ResizeObserver(place) : null;
      for (const cell of [table, ...before]) observer?.observe(cell);
      place();
    });
  }
}

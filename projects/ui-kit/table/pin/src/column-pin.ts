import { DestroyRef, Directive, ElementRef, afterEveryRender, computed, effect, inject, input, signal } from '@angular/core';

/** Which edge of the table's box a pinned column stays at. */
export type NasColumnPinEdge = 'start' | 'end';

/** Where each of a row's first five cells stands from the start edge, as its header cell measured it. */
const OFFSETS = [
  'var(--nas-pin-0, 0px)',
  'var(--nas-pin-1, 0px)',
  'var(--nas-pin-2, 0px)',
  'var(--nas-pin-3, 0px)',
  'var(--nas-pin-4, 0px)',
];

/** Where each of a row's last five cells stands from the end edge, counted from the last cell. */
const END_OFFSETS = [
  'var(--nas-pin-end-0, 0px)',
  'var(--nas-pin-end-1, 0px)',
  'var(--nas-pin-end-2, 0px)',
  'var(--nas-pin-end-3, 0px)',
  'var(--nas-pin-end-4, 0px)',
];

/** A pinned cell's look: it stays in place over the cells that scroll under it, and is an ordinary cell in print. */
const PINNED_CLASSES = ['sticky', 'z-[1]', 'bg-[var(--nas-pin-ground,var(--color-base-100))]', 'print:static'];

/**
 * Keeps a column in place while the table scrolls sideways. Add it to every cell in the column. Only works in the first five columns,
 * or with `nasColumnPin="end"` in the last five.
 *
 * The header cell measures how far its column sits from the edge it is pinned to and every cell of the column stands there, so the
 * page's own widths (`table-fixed` and widths summing to 100) are kept, and a column between it and that edge may be resized, hidden
 * or shown. With `null` the cell is an ordinary one, so a page can pin and unpin a column. In print it is an ordinary cell.
 */
@Directive({
  selector: '[nasColumnPin]',
  host: {
    'data-pinned': '',
    class: 'sticky z-[1] bg-[var(--nas-pin-ground,var(--color-base-100))] print:static',
    '[attr.data-pinned]': "edge() === null ? null : edge() === 'end' ? 'end' : ''",
    '[style.inset-inline-start]': 'startOffset()',
    '[style.inset-inline-end]': 'endOffset()',
  },
})
export class NasColumnPin {
  /** The edge the column stays at: `start` or `end`. With no value it is `start`, and with `null` the column is not pinned. @default '' */
  readonly nasColumnPin = input<NasColumnPinEdge | '' | null>('');

  private readonly cell = inject<ElementRef<HTMLTableCellElement>>(ElementRef).nativeElement;
  /** How many cells stand between this one and the edge it is pinned to. */
  private readonly at = signal<number | null>(null);
  /**
   * The edge the column is pinned to, or null for a column that is not pinned. The cell says it in `data-pinned`: empty for the start
   * edge, `end` for the end edge, and no attribute when it is not pinned.
   */
  protected readonly edge = computed<NasColumnPinEdge | null>(() => {
    const edge = this.nasColumnPin();
    return edge === null ? null : edge === 'end' ? 'end' : 'start';
  });

  protected readonly startOffset = computed(() => this.offsetAt('start', OFFSETS));
  protected readonly endOffset = computed(() => this.offsetAt('end', END_OFFSETS));

  constructor() {
    let observer: ResizeObserver | null = null;
    let measured: { readonly edge: NasColumnPinEdge; readonly cells: readonly HTMLElement[] } | null = null;
    inject(DestroyRef).onDestroy(() => observer?.disconnect());
    // A pinned cell wears its look from the start. The look comes off a cell that is not pinned, and goes back on when it is again.
    let worn = true;
    effect(() => {
      const pinned = this.edge() !== null;
      if (pinned === worn) return;
      worn = pinned;
      for (const name of PINNED_CLASSES) this.cell.classList.toggle(name, pinned);
    });
    // The column's place in its row, read after every render: the page may hide or show a column beside it at any time, and may
    // pin it to the other edge or to none.
    afterEveryRender(() => {
      const edge = this.edge();
      const row = [...(this.cell.parentElement?.children ?? [])] as HTMLElement[];
      const index = this.cell.cellIndex;
      const at = edge === 'end' ? row.length - 1 - index : index;
      this.at.set(edge === null ? null : at);
      if (edge === null || this.cell.localName !== 'th') {
        if (edge === null) {
          observer?.disconnect();
          observer = null;
          measured = null;
        }
        return;
      }
      const table = this.cell.closest('table');
      const view = this.cell.ownerDocument.defaultView;
      if (!table || !view) return;
      // The cells between this one and its edge: the ones before it, or the ones after it.
      const between = edge === 'end' ? row.slice(index + 1) : row.slice(0, index);
      if (measured?.edge === edge && measured.cells.length === between.length && between.every((cell, i) => cell === measured!.cells[i]))
        return;
      measured = { edge, cells: between };
      const name = edge === 'end' ? `--nas-pin-end-${at}` : `--nas-pin-${at}`;
      const place = (): void => table.style.setProperty(name, `${between.reduce((sum, cell) => sum + cell.offsetWidth, 0)}px`);
      observer?.disconnect();
      observer = view.ResizeObserver ? new view.ResizeObserver(place) : null;
      for (const cell of [table, ...between]) observer?.observe(cell);
      place();
    });
  }

  private offsetAt(edge: NasColumnPinEdge, offsets: readonly string[]): string | null {
    const at = this.at();
    return this.edge() !== edge || at === null ? null : (offsets[at] ?? null);
  }
}

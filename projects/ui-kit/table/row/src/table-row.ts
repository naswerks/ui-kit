import { Directive, ElementRef, computed, contentChild, inject, input } from '@angular/core';
import { NasTable } from '@naswerks/ui-kit/table/source';

/**
 * What a press inside a row belongs to rather than the row: a control of the row's own, anything that takes focus, or a panel drawn
 * inside the row (a dialog, a popover).
 */
const NOT_THE_ROW =
  'a[href], button, input, select, textarea, label, summary, details, [contenteditable], [tabindex], [role="button"], [role="checkbox"], ' +
  '[role="menuitem"], dialog, [role="dialog"], [role="alertdialog"], [popover]';

/**
 * The link or button that a click on the row follows.
 *
 * Enter on it is its own (it follows the
 * link or presses the button); a press anywhere else on the row presses it too.
 */
@Directive({ selector: '[nasTableRowLink]', host: { 'data-part': 'table-row-link' } })
export class NasTableRowLink {
  /** The link's element. */
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

/**
 * Makes a whole row clickable.
 *
 * A press on the row outside its own controls presses its link (no arrow keys move
 * between rows: the link is the row's tab stop, then its own controls, in order). In a table over a source it carries
 * `aria-rowindex`, its place in the whole list, while only some rows are drawn, and `data-selected` while it is picked. In a table
 * with no source, whose rows the page holds, it needs no key (`<tr nasTableRow>`) and carries neither.
 */
@Directive({
  selector: 'tr[nasTableRow]',
  host: {
    'data-part': 'table-row',
    '[attr.aria-rowindex]': 'rowIndex()',
    '[attr.data-selected]': 'selected() || null',
    '[class.cursor-pointer]': '!!link()',
    '(click)': 'onClick($event)',
  },
})
export class NasTableRow<K = unknown> {
  /** The row's key. Leave it empty if the table has no source. */
  readonly nasTableRow = input.required<K>();

  /** The row's element. */
  readonly element = inject<ElementRef<HTMLTableRowElement>>(ElementRef).nativeElement;
  private readonly table = inject(NasTable, { optional: true }) as NasTable<unknown, K, unknown> | null;
  protected readonly link = contentChild(NasTableRowLink, { descendants: true });

  protected readonly rowIndex = computed(() => this.table?.rowIndexOf(this.nasTableRow()) ?? null);
  protected readonly selected = computed(() => this.table?.nasTable().isSelected(this.nasTableRow()) ?? false);

  protected onClick(event: MouseEvent): void {
    const link = this.link()?.element;
    if (!link || event.defaultPrevented || event.button !== 0) return;
    // The path the press took, not where its target is now: a press may take the panel it was in off the page before it gets here.
    const path = event.composedPath();
    const inside = path.slice(0, path.indexOf(this.element)) as Partial<Element>[];
    if (inside.some((at) => at === link || at.matches?.(NOT_THE_ROW))) return;
    // A press that ends a selection of the row's words selects them; it opens nothing.
    if ((this.element.ownerDocument.defaultView?.getSelection()?.toString() ?? '').length > 0) return;
    link.click();
  }
}

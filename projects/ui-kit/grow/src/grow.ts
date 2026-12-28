import { DOCUMENT } from '@angular/common';
import { Directive, ElementRef, afterEveryRender, inject, input, numberAttribute, signal } from '@angular/core';

/**
 * Makes a textarea grow as the user types.
 *
 * Where the browser sizes a field to its content (`field-sizing: content`), it is that, a least height and a maximum height;
 * elsewhere the text area measures its own scroll height as the text changes, to the same maximum. The `rows` a host sets stay its
 * least height, past the most rows too.
 */
@Directive({
  selector: 'textarea[nasGrow]',
  host: {
    'data-grow': '',
    '[style.field-sizing]': "sized() ? 'content' : null",
    '[style.min-block-size]': 'minHeight()',
    '[style.max-block-size]': 'maxHeight()',
    '[style.overflow-y]': 'overflow()',
    '(input)': 'fit()',
  },
})
export class NasGrow {
  /** The most rows it grows to. The default is eight. @default 8 */
  readonly nasGrow = input(8, { transform: (value: unknown) => numberAttribute(value, 8) || 8 });

  private readonly element = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView;
  /** The browser sizes the field to its content itself. */
  protected readonly sized = signal(false);
  protected readonly minHeight = signal<string | null>(null);
  protected readonly maxHeight = signal<string | null>(null);
  protected readonly overflow = signal<string | null>(null);
  /** The rows the heights were measured for: the host's own, and the most. */
  private measured: { readonly rows: number; readonly most: number } | null = null;

  constructor() {
    // After each render: a value a form or the page sets, or a changed number of rows, fires no input event.
    afterEveryRender(() => {
      this.measure();
      this.fit();
    });
  }

  /** The least and the most height, measured again when a number of rows changes. */
  private measure(): void {
    if (!this.view) return;
    // With no `rows` of its own a text area says two, which nobody asked for.
    const rows = this.element.hasAttribute('rows') ? this.element.rows : 0;
    const most = Math.max(this.nasGrow(), rows);
    if (this.measured?.rows === rows && this.measured.most === most) return;
    this.measured = { rows, most };
    this.sized.set(this.view.CSS?.supports?.('field-sizing', 'content') === true);
    this.maxHeight.set(`${this.heightOf(most)}px`);
    // Sized to its content, a text area is one line at least and leaves its `rows` out. The page's own least height stays where it is
    // the taller.
    const { style } = this.element;
    const held = style.minBlockSize;
    style.minBlockSize = '';
    const own = parseFloat(this.view.getComputedStyle(this.element).minHeight) || 0;
    style.minBlockSize = held;
    const least = this.heightOf(rows);
    this.minHeight.set(this.sized() && rows > 1 && least > own ? `${least}px` : null);
  }

  /** The height of a number of rows: the line's height times the rows, with the box's padding and border. */
  private heightOf(rows: number): number {
    const style = this.view!.getComputedStyle(this.element);
    const font = parseFloat(style.fontSize) || 16;
    const line = parseFloat(style.lineHeight) || font * 1.5;
    const edges = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']
      .map((side) => parseFloat(style[side as keyof CSSStyleDeclaration] as string) || 0)
      .reduce((sum, px) => sum + px, 0);
    return Math.round(line * rows + edges);
  }

  /** The measured text area: as tall as its text, up to the most rows, then a scroll. */
  protected fit(): void {
    if (!this.measured || this.sized() || !this.view) return;
    const max = this.heightOf(this.measured.most);
    const style = this.view.getComputedStyle(this.element);
    const borders = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    this.element.style.height = 'auto';
    const wanted = this.element.scrollHeight + borders;
    this.element.style.height = `${Math.min(wanted, max)}px`;
    this.overflow.set(wanted > max ? 'auto' : 'hidden');
  }
}

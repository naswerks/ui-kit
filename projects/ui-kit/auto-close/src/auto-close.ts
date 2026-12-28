import { Directive, ElementRef, booleanAttribute, inject, input } from '@angular/core';
import { ɵinjectMenuLayer as injectMenuLayer } from '@naswerks/ui-kit/core';

/**
 * Closes a details menu when the user clicks outside it or presses Escape.
 *
 * A native `<details>` toggles only on its own summary, so without this an open menu stays
 * open over the page. What opens over the menu, a dialog an item asks for among it, has the Escape and the press first.
 *
 * `nasAutoCloseFocus` adds a menu's two keyboard paths: focus leaving the menu closes it, and Escape hands focus back to its
 * `<summary>` when focus was inside, so a keyboard never lands on a hidden button.
 */
@Directive({
  selector: 'details[nasAutoClose]',
  exportAs: 'nasAutoClose',
  host: {
    '(focusout)': 'onFocusOut($event)',
  },
})
export class NasAutoClose {
  private readonly host = inject<ElementRef<HTMLDetailsElement>>(ElementRef);
  /** Also closes the menu when focus leaves it, and returns focus to the button on Escape. @default false */
  readonly nasAutoCloseFocus = input(false, { transform: booleanAttribute });

  constructor() {
    const summary = () => (this.nasAutoCloseFocus() ? this.host.nativeElement.querySelector<HTMLElement>(':scope > summary') : null);
    injectMenuLayer(() => this.host.nativeElement, {
      opener: summary,
      close: (why) => {
        const details = this.host.nativeElement;
        const focusInside = details.contains(details.ownerDocument.activeElement);
        this.close();
        if (why === 'escape' && focusInside) summary()?.focus();
      },
    });
  }

  /** Closes the menu. */
  close(): void {
    if (this.host.nativeElement.open) this.host.nativeElement.open = false;
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!this.nasAutoCloseFocus()) return;
    const next = event.relatedTarget as Node | null;
    if (next && !this.host.nativeElement.contains(next)) this.close();
  }
}

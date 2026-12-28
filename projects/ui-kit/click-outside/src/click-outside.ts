import { DOCUMENT, DestroyRef, Directive, ElementRef, afterNextRender, inject, output } from '@angular/core';

/**
 * Tells you when the user clicks outside an element.
 *
 * It listens from the first render, in a browser only.
 */
@Directive({ selector: '[nasClickOutside]' })
export class NasClickOutside {
  /** The user clicked outside the element. */
  readonly clickOutside = output<void>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    const doc = inject(DOCUMENT);
    const onClick = (event: Event) => {
      if (!this.isInside(event.target as Node | null)) this.clickOutside.emit();
    };
    afterNextRender(() => doc.addEventListener('click', onClick));
    inject(DestroyRef).onDestroy(() => doc.removeEventListener('click', onClick));
  }

  /** Whether a node is inside the element. */
  isInside(node: Node | null): boolean {
    return !!node && (node === this.element.nativeElement || this.element.nativeElement.contains(node));
  }
}

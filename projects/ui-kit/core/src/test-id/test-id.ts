import { Directive, ElementRef, Renderer2, effect, inject, input } from '@angular/core';
import { NAS_UI_KIT } from '../ui-kit/ui-kit';

/**
 * Adds a test ID to an element, using the attribute from `provideUiKit({ testIdAttribute })`.
 *
 * No id, no attribute. Each part derives the ids of its other pieces from
 * its own (`{id}-panel`, `{id}-option-{key}`).
 */
@Directive({ selector: '[nasTestId]' })
export class NasTestId {
  /** The test ID. Null adds nothing. @default null */
  readonly nasTestId = input<string | null | undefined>(null);

  constructor() {
    const element = inject<ElementRef<Element>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    const attribute = inject(NAS_UI_KIT).testIdAttribute;
    effect(() => {
      const id = this.nasTestId();
      if (id) renderer.setAttribute(element, attribute, id);
      else renderer.removeAttribute(element, attribute);
    });
  }
}

/** Returns the test ID of a piece: `{id}-{piece}`, or null without an ID. */
export function testIdOf(id: string | null | undefined, piece: string): string | null {
  return id ? `${id}-${piece}` : null;
}

/** Turns a value into the end of a test ID, with `_` for spaces. */
export function testIdKey(key: string): string {
  return key.replace(/\s+/g, '_');
}

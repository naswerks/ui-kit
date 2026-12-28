import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/** The ARIA attributes that can hold a list of IDs. */
export type NasAriaIdList = 'aria-describedby' | 'aria-labelledby' | 'aria-controls';

const idsOf = (value: string | null): string[] => (value ?? '').split(/\s+/).filter(Boolean);

/** Adds IDs to an ARIA attribute and keeps the ones that are already there. */
export function addAriaIds(element: Element, attribute: NasAriaIdList, ids: readonly string[]): void {
  const now = idsOf(element.getAttribute(attribute));
  const next = [...now, ...ids.filter((id) => id && !now.includes(id))];
  if (next.length !== now.length) element.setAttribute(attribute, next.join(' '));
}

/** Removes IDs from an ARIA attribute and keeps the others. */
export function removeAriaIds(element: Element, attribute: NasAriaIdList, ids: readonly string[]): void {
  const now = idsOf(element.getAttribute(attribute));
  const next = now.filter((id) => !ids.includes(id));
  if (next.length === now.length) return;
  if (next.length > 0) element.setAttribute(attribute, next.join(' '));
  else element.removeAttribute(attribute);
}

const asList = (value: string | readonly (string | null | undefined)[] | null | undefined): string[] =>
  typeof value === 'string' ? idsOf(value) : (value ?? []).filter((id): id is string => !!id);

/** Adds IDs to an element's `aria-describedby`, `aria-labelledby` or `aria-controls` without removing the ones that are already there. */
@Directive({ selector: '[nasDescribedBy],[nasLabelledBy],[nasControls]' })
export class NasAriaIds {
  /** IDs to add to `aria-describedby`. @default null */
  readonly nasDescribedBy = input<string | readonly (string | null | undefined)[] | null>(null);
  /** IDs to add to `aria-labelledby`. @default null */
  readonly nasLabelledBy = input<string | readonly (string | null | undefined)[] | null>(null);
  /** IDs to add to `aria-controls`. @default null */
  readonly nasControls = input<string | readonly (string | null | undefined)[] | null>(null);

  constructor() {
    const element = inject<ElementRef<Element>>(ElementRef).nativeElement;
    const keep = (attribute: NasAriaIdList, read: () => string[]) => {
      let held: string[] = [];
      effect(() => {
        const ids = read();
        removeAriaIds(
          element,
          attribute,
          held.filter((id) => !ids.includes(id)),
        );
        addAriaIds(element, attribute, ids);
        held = ids;
      });
    };
    keep('aria-describedby', () => asList(this.nasDescribedBy()));
    keep('aria-labelledby', () => asList(this.nasLabelledBy()));
    keep('aria-controls', () => asList(this.nasControls()));
  }
}

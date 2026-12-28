/**
 * Opening an `[nasPopover]` card from a spec, as a person does: press its trigger. A card is on the page only while open, and it
 * opens over the page (the browser's top layer), outside the fixture's element, so its parts are read off the document.
 */

/** Opens the popover behind a button. Wait for the page to update before you look for its content. */
export function openPopover(trigger: Element | null | undefined): void {
  if (!trigger) throw new Error('no popover trigger');
  if (trigger.getAttribute('aria-expanded') !== 'true') (trigger as HTMLElement).click();
}

/** Finds an element on the page by its test ID. */
export function onPage(testId: string, attribute = 'data-testid'): Element | null {
  return document.querySelector(`[${attribute}="${testId}"]`);
}

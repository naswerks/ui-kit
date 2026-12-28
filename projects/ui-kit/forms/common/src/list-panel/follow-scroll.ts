import type { OverlayRef } from '@angular/cdk/overlay';

/**
 * Keeps an open panel at its trigger while the page scrolls. The overlay follows the window's own scrolling; a page that scrolls
 * inside an element (an app shell's content area, a dialog's body) tells nobody, so this hears every scroll in the document but
 * the panel's own, and places the panel again when what scrolled holds the trigger. Once the trigger has left the view of what
 * scrolled, it calls `left` instead. Returns what stops it.
 */
export function followScroll(
  doc: Document,
  panel: () => OverlayRef | null | undefined,
  trigger: () => Element | null,
  left: () => void,
): () => void {
  const onScroll = (event: Event): void => {
    const ref = panel();
    const shown = ref?.overlayElement;
    const scrolled = event.target as (Node & Partial<Element>) | null;
    if (!ref || !shown || !scrolled || shown.contains(scrolled)) return;
    const at = trigger();
    // What scrolled does not hold the trigger, so the trigger has not moved: a list elsewhere on the page, a dialog over it.
    if (at && !scrolled.contains(at)) return;
    if (at && outOfView(doc, at, scrolled)) left();
    // The window's own scrolling is the overlay's to follow: it places the panel itself.
    else if ((scrolled as Node) !== doc) ref.updatePosition();
  };
  doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return () => doc.removeEventListener('scroll', onScroll, { capture: true });
}

/** Whether a trigger stands wholly outside the box of what scrolled: an element's own box, or the window's for the document. */
function outOfView(doc: Document, trigger: Element, scrolled: Node & Partial<Element>): boolean {
  const view = doc.defaultView;
  const box = scrolled.getBoundingClientRect?.() ?? { top: 0, left: 0, bottom: view?.innerHeight ?? 0, right: view?.innerWidth ?? 0 };
  const at = trigger.getBoundingClientRect();
  return at.bottom <= box.top || at.top >= box.bottom || at.right <= box.left || at.left >= box.right;
}

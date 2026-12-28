import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject } from '@angular/core';

/** An element the kit keeps usable over an open modal dialog, and where it lives when no dialog is open. */
interface Followed {
  readonly element: HTMLElement;
  /** Marks the element's own place on the page while it sits in a dialog. */
  readonly home: Comment;
  /** The dialog it sits in now, or null at home. */
  inDialog: HTMLDialogElement | null;
}

/** The two regions the kit adds to a host's open modal dialog that has none (`nas-live-region` draws the same). */
const REGIONS = [
  { role: 'status', live: 'polite', part: 'live-polite' },
  { role: 'alert', live: 'assertive', part: 'live-assertive' },
] as const;

/** How long a cleared live region rests before its new words, so a reader hears the words as new. */
const ANNOUNCE_DELAY_MS = 100;

/** How long a live region keeps its words before others may take their place: time for a reader to take them. */
const ANNOUNCE_HOLD_MS = 500;

/** Words waiting to be said, and where to say them when no modal dialog is open. */
interface Said {
  readonly words: string;
  readonly fallback: Element | null;
}

/** What one kind of live region, polite or assertive, has yet to say. */
interface Queue {
  readonly part: 'live-polite' | 'live-assertive';
  readonly waiting: Said[];
  /** It is between clearing a region and letting its words go: what arrives now waits. */
  busy: boolean;
}

/** Whether an open dialog is modal: in the top layer, everything outside it inert. */
function isModal(dialog: HTMLDialogElement): boolean {
  if (!dialog.isConnected || !dialog.hasAttribute('open')) return false;
  try {
    return dialog.matches(':modal');
  } catch {
    return false;
  }
}

// What must stay usable over an open modal dialog moves into it. `showModal()` makes everything outside the dialog inert, a toast
// or a banner drawn above it in the top layer included: seen, but not pressed, hovered, focused or read aloud. So this service
// keeps the open modal dialogs in their order of opening (a host's own `<dialog>` too: it watches every dialog's `open` attribute)
// and moves each element it follows into the topmost one, and back to its own place when that dialog closes. It moves with
// `moveBefore` where the browser has it, which keeps focus and an open popover, and with `append` where it does not, restoring
// both. The toast host and a site banner follow it; a picker, a menu and a tooltip opened inside a dialog are drawn inside it
// already.
//
// It also answers where a toast is said aloud: the topmost open modal dialog's live region (`nas-live-region`, added to a host's
// dialog that has none), since a region moved into a dialog can lose what it says.
//
// It starts watching on the first `follow()`, in a browser only; a server render never calls it.
/** Keeps elements such as toasts and banners usable while a modal dialog is open, by moving them into the dialog. */
@Injectable({ providedIn: 'root' })
export class NasFloating {
  private readonly doc = inject(DOCUMENT);
  /** The open modal dialogs, in the order they opened: the last is on top. */
  private readonly dialogs: HTMLDialogElement[] = [];
  private readonly followed: Followed[] = [];
  private observer: MutationObserver | null = null;
  private readonly polite: Queue = { part: 'live-polite', waiting: [], busy: false };
  private readonly assertive: Queue = { part: 'live-assertive', waiting: [], busy: false };

  constructor() {
    // The application ends: stop watching, and put each followed element back in its own place.
    inject(DestroyRef).onDestroy(() => {
      this.observer?.disconnect();
      this.observer = null;
      for (const entry of this.followed.splice(0)) {
        if (entry.inDialog) this.moveHome(entry);
        entry.home.remove();
      }
      this.dialogs.length = 0;
    });
  }

  /** Keeps an element usable while a dialog is open. Returns a function that stops it. */
  follow(element: HTMLElement): () => void {
    this.watch();
    const home = this.doc.createComment('nas-floating');
    const entry: Followed = { element, home, inDialog: null };
    this.followed.push(entry);
    this.place(entry);
    return () => {
      const at = this.followed.indexOf(entry);
      if (at < 0) return;
      this.followed.splice(at, 1);
      if (entry.inDialog) this.moveHome(entry);
      entry.home.remove();
    };
  }

  /** The top open modal dialog, or null. */
  topDialog(): HTMLDialogElement | null {
    this.refresh();
    return this.dialogs[this.dialogs.length - 1] ?? null;
  }

  // Says `words` aloud through the topmost open modal dialog's live region, else through `fallback` (the toast host's own region,
  // on the page). `assertive` for an error, which interrupts; polite otherwise. Words that come together are said together, each on
  // a line of its own; later ones wait until a reader has had time to take those before them, and then replace them.
  /** Reads a message to screen readers, through the open dialog or else the live region in `fallback`. Set `assertive` for errors. */
  announce(words: string, assertive: boolean, fallback: Element | null): void {
    if (!this.doc.defaultView) return; // a server render says nothing aloud
    const queue = assertive ? this.assertive : this.polite;
    queue.waiting.push({ words, fallback });
    if (!queue.busy) this.say(queue);
  }

  /** Clears the region the waiting words go to and, once it has rested, writes them all. */
  private say(queue: Queue): void {
    queue.busy = true;
    for (const { fallback } of queue.waiting) this.regionOf(queue, fallback)?.replaceChildren();
    setTimeout(() => {
      // Where they are said is asked again now: the dialog on top may have closed since.
      const lines = new Map<HTMLElement, HTMLElement[]>();
      for (const { words, fallback } of queue.waiting.splice(0)) {
        const region = this.regionOf(queue, fallback);
        if (!region) continue;
        const line = this.doc.createElement('div');
        line.textContent = words;
        lines.set(region, [...(lines.get(region) ?? []), line]);
      }
      for (const [region, said] of lines) region.replaceChildren(...said);
      setTimeout(() => {
        queue.busy = false;
        if (queue.waiting.length > 0) this.say(queue);
      }, ANNOUNCE_HOLD_MS);
    }, ANNOUNCE_DELAY_MS);
  }

  /** The region words are said through now: the topmost open modal dialog's, else the fallback's. */
  private regionOf(queue: Queue, fallback: Element | null): HTMLElement | null {
    const top = this.topDialog();
    return (top ? this.regionIn(top) : fallback)?.querySelector<HTMLElement>(`[data-part="${queue.part}"]`) ?? null;
  }

  /** The dialog's live region: its own (`nas-live-region` or the kit's markup), or one the kit adds as the dialog's last child. */
  private regionIn(dialog: HTMLDialogElement): Element {
    const own = Array.from(dialog.querySelectorAll('[data-part="live-region"]')).find((region) => region.closest('dialog') === dialog);
    if (own) return own;
    const region = this.doc.createElement('div');
    region.setAttribute('data-part', 'live-region');
    region.className = 'contents';
    for (const { role, live, part } of REGIONS) {
      const child = this.doc.createElement('div');
      child.className = 'sr-only';
      child.setAttribute('role', role);
      child.setAttribute('aria-live', live);
      child.setAttribute('aria-atomic', 'true');
      child.setAttribute('data-part', part);
      region.append(child);
    }
    dialog.append(region);
    return region;
  }

  /** Starts watching every dialog's `open` attribute and the page's tree, once, in a browser. */
  private watch(): void {
    if (this.observer) return;
    const Observer = this.doc.defaultView?.MutationObserver;
    if (typeof Observer !== 'function') return;
    // Dialogs open before the watch began, in the page's order.
    this.dialogs.push(...Array.from(this.doc.querySelectorAll('dialog')).filter(isModal));
    this.observer = new Observer((records) => {
      for (const record of records) {
        const target = record.target as Element;
        if (record.type === 'attributes' && target.tagName === 'DIALOG') {
          const dialog = target as HTMLDialogElement;
          const at = this.dialogs.indexOf(dialog);
          if (isModal(dialog) && at < 0) this.dialogs.push(dialog);
          else if (!isModal(dialog) && at >= 0) this.dialogs.splice(at, 1);
        }
      }
      this.settle();
    });
    this.observer.observe(this.doc.documentElement, { attributes: true, attributeFilter: ['open'], childList: true, subtree: true });
  }

  /** Drops the dialogs that closed or left the page. */
  private refresh(): void {
    for (let i = this.dialogs.length - 1; i >= 0; i--) if (!isModal(this.dialogs[i]!)) this.dialogs.splice(i, 1);
  }

  /** Puts every followed element where it belongs now. */
  private settle(): void {
    this.refresh();
    for (const entry of this.followed) this.place(entry);
  }

  private place(entry: Followed): void {
    const top = this.topDialog();
    if (entry.inDialog === top && (!top || top.contains(entry.element))) return;
    if (top) this.moveInto(entry, top);
    else this.moveHome(entry);
  }

  private moveInto(entry: Followed, dialog: HTMLDialogElement): void {
    if (!entry.inDialog) {
      // Leaving home: mark the place to come back to.
      entry.element.before(entry.home);
    }
    this.move(entry.element, dialog, null);
    entry.inDialog = dialog;
  }

  private moveHome(entry: Followed): void {
    const parent = entry.home.parentNode;
    entry.inDialog = null;
    if (!parent) return;
    this.move(entry.element, parent, entry.home);
    entry.home.remove();
  }

  /**
   * Moves an element before `next` in `parent` (at its end when null): `moveBefore` keeps its state; `insertBefore` re-inserts it,
   * so its focus and an open popover inside it are put back.
   */
  private move(element: HTMLElement, parent: Node, next: Node | null): void {
    const keeping = parent as Node & { moveBefore?: (node: Node, child: Node | null) => void };
    if (typeof keeping.moveBefore === 'function' && element.isConnected && (parent as Node).isConnected) {
      try {
        keeping.moveBefore(element, next);
        return;
      } catch {
        // A move the browser refuses (across documents, or an element it cannot keep): fall back to inserting.
      }
    }
    const active = this.doc.activeElement as HTMLElement | null;
    const hadFocus = active && element.contains(active) ? active : null;
    const popovers = Array.from(element.querySelectorAll<HTMLElement>('[popover]'))
      .concat(element.hasAttribute('popover') ? [element] : [])
      .filter((popover) => {
        try {
          return popover.matches(':popover-open');
        } catch {
          return false;
        }
      });
    parent.insertBefore(element, next);
    for (const popover of popovers) {
      try {
        popover.showPopover();
      } catch {
        // Not a popover here: nothing to put back.
      }
    }
    hadFocus?.focus({ preventScroll: true });
  }
}

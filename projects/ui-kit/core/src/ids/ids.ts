import { isPlatformServer } from '@angular/common';
import { ElementRef, Injectable, PLATFORM_ID, TransferState, inject, makeStateKey } from '@angular/core';

/** How many ids the server gave, which its page carries to the browser. */
const SERVED = makeStateKey<number>('nas-ids');

/** What the server writes on a part's element: the ids it gave the part, until the browser's part takes them up. */
const MARK = 'data-nas-ids';

/** The element of the part being made, or null where the call comes from anywhere else. */
function elementBeingMade(): Element | null {
  try {
    const node = inject<ElementRef<Node>>(ElementRef, { optional: true })?.nativeElement;
    return node?.nodeType === 1 ? (node as Element) : null;
  } catch {
    // Outside an injection context: an id asked for on a press, say.
    return null;
  }
}

// Hands each part the ids it writes on the page, from one counter per application, never per module. A part asks once, when it is
// made, so its ids hold for its whole life.
//
// On a page from a server a part keeps the id the server gave it: the server writes it on the part's element, and the part the
// browser makes on that element takes it from there. So the two agree whatever the browser draws that the server did not, a phone's
// menu before the page among them. An id for what the browser alone draws counts on from the server's last, so it is never one the
// page already has.
/** Creates unique IDs that match between the server and the browser. */
@Injectable({ providedIn: 'root' })
export class NasIds {
  private readonly server = isPlatformServer(inject(PLATFORM_ID));
  private readonly served: number;
  private count: number;

  constructor() {
    const state = inject(TransferState);
    this.served = this.server ? 0 : state.get(SERVED, 0);
    this.count = this.served;
    if (this.server) state.onSerialize(SERVED, () => this.count);
  }

  /** Returns the next ID, such as `nas-select-1`. Call it while your component is created, so the server and the browser agree. */
  next(prefix: string): string {
    const element = this.server || this.served > 0 ? elementBeingMade() : null;
    const marked = element?.getAttribute(MARK)?.split(' ') ?? [];
    if (element && !this.server) {
      const kept = marked.find((id) => id.slice(0, id.lastIndexOf('-')) === prefix);
      if (kept) {
        const left = marked.filter((id) => id !== kept);
        if (left.length > 0) element.setAttribute(MARK, left.join(' '));
        else element.removeAttribute(MARK);
        return kept;
      }
    }
    this.count += 1;
    const id = `${prefix}-${this.count}`;
    if (element && this.server) element.setAttribute(MARK, [...marked, id].join(' '));
    return id;
  }
}

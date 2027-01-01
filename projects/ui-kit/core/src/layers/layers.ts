import { DOCUMENT, DestroyRef, Injectable, NgZone, afterNextRender, inject } from '@angular/core';
import { isComposing } from '../composing/composing';

/** Why a layer is asked to close: Escape, a press outside it, or what it stands in having closed. */
export type LayerEnd = 'escape' | 'press' | 'gone';

/** Something open over the page: a list, a menu, a popover, a dialog. */
export interface Layer {
  /**
   * - `over`: a panel. Escape closes it, wherever focus is, and so does a press outside it.
   * - `beside`: a dialog beside a page still in use. Escape closes it while focus is inside it, and a press elsewhere is the page's.
   * - `modal`: a modal dialog, all else out of reach. The browser closes it on Escape.
   */
  readonly kind: 'over' | 'beside' | 'modal';
  /** What it draws. */
  readonly panel: HTMLElement;
  /** What it was opened from, which has focus back; a press on it is not outside the layer. */
  readonly opener?: HTMLElement | null;
  /** Where it stands in the page, when it is not at its opener. */
  readonly place?: HTMLElement | null;
  /** Whether a modal dialog refuses to close now. */
  readonly refuses?: () => boolean;
  close(why: LayerEnd): void;
}

/** A layer as it was opened. */
interface Open extends Layer {
  readonly place: HTMLElement;
  /** What was open already, whoever opened it: anything else open now came later. */
  readonly under: Set<EventTarget>;
  readonly stop: AbortController;
}

/**
 * What a browser, the CDK or another library, whose overlays a host marks with `data-nas-overlay`, draws over the page; what of it is
 * open; and what of that the browser closes, on Escape or a press outside.
 */
const DRAWN = '[popover], dialog, .cdk-overlay-container > *, [data-nas-overlay]';
const DRAWN_NOW = ':is(:popover-open, dialog[open], .cdk-overlay-container > *, [data-nas-overlay]:not([hidden]))';
const CLOSED_BY_BROWSER = ':is(dialog:modal, :popover-open:not([popover="manual"]), select:open)';
/** What belongs to no layer: a press on it is outside none. */
const APART = 'nas-toast-host, [role="tooltip"]';
/** What a dialog under a layer hears a press outside itself by. */
const BACKDROP = 'dialog, .modal-backdrop *';
/** How long the click of a press may take to come once the last layer has gone. */
const CLICK_MS = 1000;

const matches = (path: readonly EventTarget[], selector: string) => path.some((at) => at instanceof Element && at.matches(selector));
/** Whether an event came from a layer, or from what opened it. */
const isOn = ({ panel, opener }: Layer, path: readonly EventTarget[]) => path.includes(panel) || (!!opener && path.includes(opener));

/**
 * Everything the kit has open over the page, in the order it opened. One Escape goes to one layer, the newest, and a press outside
 * reaches one, the newest. Each part says when it opens and how it closes; the page is listened to only while something is open.
 *
 * An Escape is heard where a layer is and at the root of the page, after everything on the way: a list or a title being edited that
 * has used the key has marked it. It then goes no further, so neither the page nor an overlay of its own under the layer acts on it
 * too. With an overlay of the page's own open over the layer the key goes on, since the CDK gives it out at the body, and is heard at
 * the root unless the overlay has used it.
 *
 * What a press reaches is settled as it begins: a list that closes as focus leaves it, before the click arrives, has still taken the
 * press, and a menu that opens on a press is not closed by its release.
 */
@Injectable({ providedIn: 'root' })
export class Layers {
  private readonly doc = inject(DOCUMENT);
  private readonly zone = inject(NgZone);
  /** The open layers, the newest last. */
  private layers: Open[] = [];
  /** The pointer's last press, and the layer it closes. */
  private press: { layer: Open | null } | null = null;
  private stop: AbortController | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop?.abort());
  }

  /** A layer opened: it is the newest. Answers the function that takes it off. */
  add(layer: Layer): () => void {
    this.listen();
    const { panel, opener } = layer;
    const stop = new AbortController();
    const open: Open = { ...layer, place: layer.place ?? opener ?? panel, under: new Set(this.all(DRAWN_NOW)), stop };
    this.layers.push(open);
    this.cover();
    this.zone.runOutsideAngular(() => {
      for (const at of [panel, opener]) at?.addEventListener('keydown', (event) => this.hear(event, DRAWN_NOW), { signal: stop.signal });
    });
    return () => this.drop(open);
  }

  /** Gives an Escape to the newest layer, unless something has used it, or something of the page's own that comes `first` is over it. */
  hear(event: KeyboardEvent, first = CLOSED_BY_BROWSER): void {
    if (event.key !== 'Escape' || event.defaultPrevented || isComposing(event)) return;
    if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    this.sweep();
    const path = event.composedPath();
    const layer = this.newestFirst().find(({ kind, panel }) => kind !== 'beside' || path.includes(panel));
    if (!layer || this.isUnder(layer, first)) return;
    event.stopPropagation();
    if (layer.kind === 'modal' && !event.repeat && !layer.refuses?.()) return;
    event.preventDefault();
    // A key held down closes one layer.
    if (layer.kind !== 'modal' && !event.repeat) this.zone.run(() => layer.close('escape'));
  }

  private listen(): void {
    if (this.stop) return;
    this.stop = new AbortController();
    const { signal } = this.stop;
    const first = { capture: true, signal };
    this.zone.runOutsideAngular(() => {
      for (const at of [this.doc.documentElement, this.doc])
        at.addEventListener('keydown', (event) => this.hear(event as KeyboardEvent), { signal });
      this.doc.addEventListener('pointerdown', (event) => this.onPointerdown(event), first);
      // The next click is this key's.
      this.doc.addEventListener('keydown', () => (this.press = null), first);
      for (const type of ['click', 'auxclick', 'contextmenu'] as const)
        this.doc.addEventListener(type, (event) => this.onPress(event), first);
      // Neither bubbles: heard on the way down.
      for (const type of ['close', 'toggle']) this.doc.addEventListener(type, (event) => this.onShut(event), first);
    });
  }

  private drop(layer: Open): void {
    layer.stop.abort();
    if (layer.kind === 'modal') layer.panel.removeAttribute('closedby');
    this.layers = this.layers.filter((each) => each !== layer);
    this.cover();
    this.wait();
  }

  /**
   * Lets the page go, once a press under way has had time to bring its click: one that closed the last layer by moving focus has it still to
   * come, on the backdrop of a dialog of the page's own maybe. A newer press has its own time.
   */
  private wait(): void {
    const { press } = this;
    if (press) setTimeout(() => (this.press && this.press !== press ? this.wait() : this.rest()), CLICK_MS);
    else this.rest();
  }

  /** Nothing is open: the page is listened to no more. */
  private rest(): void {
    if (this.layers.length > 0) return;
    this.stop?.abort();
    this.stop = null;
    this.press = null;
  }

  /**
   * A browser may close several modal dialogs on one Escape, those that opened with no press of a person between them: one under another
   * takes no request to close.
   */
  private cover(): void {
    const modals = this.layers.filter(({ kind }) => kind === 'modal').map(({ panel }) => panel);
    modals.pop()?.removeAttribute('closedby');
    for (const dialog of modals) dialog.setAttribute('closedby', 'none');
  }

  private onPointerdown(event: Event): void {
    this.sweep();
    this.press = { layer: this.outside(event) };
  }

  private onPress(event: MouseEvent): void {
    // A click a key or a script made stands alone. A press that began before anything was open reaches nothing.
    const press = this.press ?? (event.type === 'click' && event.detail === 0 ? { layer: this.outside(event) } : null);
    if (!press) return;
    const { layer } = press;
    // Spent: a right press brings two events, and a press on a label a second click.
    press.layer = null;
    if (event.type !== 'contextmenu') setTimeout(() => this.end(press));
    if (!layer || isOn(layer, event.composedPath())) return;
    if (event.type === 'click' && matches([event.target!], BACKDROP)) event.preventDefault();
    if (this.isShown(layer)) this.zone.run(() => layer.close('press'));
    // Focus the press gave to nothing, the page or the dialog around, goes back to what opened the layer; a text box is left, since focus
    // there raises a phone's keyboard.
    const active = this.doc.activeElement ?? this.doc.body;
    if (active.matches('body, dialog') && !layer.place.matches('input, textarea')) layer.place.focus({ preventScroll: true });
  }

  /** A press has brought its click. */
  private end(press: object): void {
    if (this.press !== press) return;
    this.press = null;
    this.rest();
  }

  /** The one layer a press closes: the newest, if it closes by one and the press is outside it. */
  private outside(event: Event): Open | null {
    const path = event.composedPath();
    if (matches(path, APART)) return null;
    for (const layer of this.newestFirst()) {
      if (layer.kind === 'modal' || isOn(layer, path) || this.isUnder(layer, CLOSED_BY_BROWSER)) return null;
      // On something that opened over the layer: a menu or a card of the page's own.
      if (path.some((at) => matches([at], DRAWN) && !layer.under.has(at) && !(at as Element).contains(layer.place))) return null;
      if (layer.kind === 'over') return layer;
    }
    return null;
  }

  /** A dialog, a `<details>` or a popover shut: it is under nothing any more, and what stood in it goes with it. */
  private onShut(event: Event): void {
    const shut = event.target as HTMLElement & { open?: boolean };
    if (shut.open || (event as ToggleEvent).newState === 'open') return;
    for (const { under } of this.layers) under.delete(shut);
    this.sweep();
  }

  /** Takes off what is not on the page any more: closed, removed, or in something closed. */
  private sweep(): void {
    for (const layer of this.layers) {
      if (this.isShown(layer)) continue;
      this.drop(layer);
      this.zone.run(() => layer.close('gone'));
    }
  }

  /** Whether a layer is still drawn: a tab or a popover of the page's own that hides what it holds says nothing to it. */
  private isShown({ panel, place }: Open): boolean {
    const { open, checkVisibility } = panel as { open?: boolean; checkVisibility?: () => boolean };
    if (!panel.isConnected || !place.isConnected || open === false || checkVisibility?.call(panel) === false) return false;
    const shut = place.closest('dialog:not([open]), details:not([open])');
    return !shut || !!shut.querySelector(':scope > summary')?.contains(place);
  }

  private newestFirst(): Open[] {
    return [...this.layers].reverse();
  }

  /** Whether something of the page's own opened over a layer. The CDK draws a panel of the kit's in a box of its own. */
  private isUnder({ under }: Open, selector: string): boolean {
    const own = new Set(this.layers.flatMap(({ panel }) => [panel, panel.parentElement]));
    return this.all(selector).some((at) => !under.has(at) && !own.has(at as HTMLElement) && !at.matches(APART));
  }

  /** None where the browser does not know the selector. */
  private all(selector: string): Element[] {
    try {
      return [...this.doc.querySelectorAll(selector)];
    } catch {
      return [];
    }
  }
}

/** A part's own place among the open layers, which it leaves as it is destroyed. For a field of the part. */
export function injectLayer(): { opened(layer: Layer): void; closed(): void; hear(event: KeyboardEvent): void } {
  const layers = inject(Layers);
  let leave: (() => void) | null = null;
  const closed = () => {
    leave?.();
    leave = null;
  };
  inject(DestroyRef).onDestroy(closed);
  return {
    closed,
    hear: (event) => layers.hear(event),
    opened: (layer) => {
      closed();
      leave = layers.add(layer);
    },
  };
}

/**
 * Keeps a `<details>` menu among the open layers while it is open, however it opened. Its `open` attribute says so at once; its `toggle`
 * event may come after a key that was waiting already.
 */
export function injectMenuLayer(
  menu: () => HTMLDetailsElement,
  { opener, close }: { opener: (menu: HTMLDetailsElement) => HTMLElement | null; close: (why: LayerEnd) => void },
): void {
  const layer = injectLayer();
  let observer: MutationObserver | null = null;
  afterNextRender(() => {
    const panel = menu();
    let wasOpen = false;
    const follow = () => {
      if (panel.open === wasOpen) return;
      wasOpen = panel.open;
      if (wasOpen) layer.opened({ kind: 'over', panel, opener: opener(panel), close });
      else layer.closed();
    };
    const Observer = panel.ownerDocument.defaultView?.MutationObserver;
    observer = Observer ? new Observer(follow) : null;
    observer?.observe(panel, { attributes: true, attributeFilter: ['open'] });
    follow();
  });
  inject(DestroyRef).onDestroy(() => observer?.disconnect());
}

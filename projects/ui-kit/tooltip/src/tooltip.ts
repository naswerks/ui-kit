import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Directive,
  ElementRef,
  Injectable,
  NgZone,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { addAriaIds, injectCoarsePointer, NAS_UI_KIT, NasIds, removeAriaIds, ɵisComposing as isComposing } from '@naswerks/ui-kit/core';

/** The bubble keeps this far from every edge of the screen, as a picker's panel does. */
export const NAS_TOOLTIP_MARGIN_PX = 8;

/** How long a hover's bubble stays after the pointer leaves the host and the bubble: time to cross the gap onto the bubble. */
const LEAVE_MS = 150;

/** How long a finger rests on a control before its words show (a platform's long press is about half a second). */
export const NAS_LONG_PRESS_MS = 500;

/** How far a finger may drift during a long press before it is a scroll or a drag, and no press at all. */
export const NAS_LONG_PRESS_SLOP_PX = 10;

/**
 * How long after the finger lifts the long press's own click may still arrive. That one click is swallowed (the press showed
 * the words; it must not also press the control); a click later than this is a new tap and goes through.
 */
export const NAS_LONG_PRESS_CLICK_MS = 600;

/** The keys that move focus: the browser's own, and the ones a list, a toolbar or a tab row moves it by. */
const FOCUS_KEYS: ReadonlySet<string> = new Set([
  'Tab',
  'F6',
  'ArrowDown',
  'ArrowUp',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'PageDown',
  'PageUp',
]);

/** How long after such a key goes down the focus it moves may land, in milliseconds: a list may draw the row it goes to first. */
const FOCUS_KEY_MS = 100;

/** A host the person already presses for something else: a tap there does its own job, never the tooltip's. */
const INTERACTIVE =
  'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"]';

/**
 * Whether a host is a control, or sits inside one: a badge inside an option, a figure inside a button, words inside a link or a
 * label of a control. The tap there is the ancestor's, and an inner tab stop would nest one control in another. A plain
 * clickable row (a `div` or a `tr` with a handler) is not a control: its tooltip keeps its own tap.
 */
function isOrInsideControl(el: Element): boolean {
  if (el.matches(INTERACTIVE) || el.parentElement?.closest(INTERACTIVE)) return true;
  const label = el.closest('label');
  return !!label && (label as HTMLLabelElement).control !== null;
}

/** The control inside `host` that `event` came from (a button the tooltip is around), or null: its tap and its keys are its own. */
function controlInside(host: Element, event: Event): Element | null {
  const from = event.target;
  if (!(from instanceof Element) || from === host) return null;
  const control = from.closest(INTERACTIVE) ?? (from.closest('label') as HTMLLabelElement | null)?.control ?? null;
  return control && control !== host && host.contains(control) ? control : null;
}

/** The host's own words, spaced as the tooltip's are. */
const ownText = (el: Element): string => (el.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Whether any box in the host clips its text: a one-line ellipsis, or a clamp of several lines run out. */
export function textIsCut(el: Element): boolean {
  return [el, ...Array.from(el.querySelectorAll('*'))].some(
    (box) => box.scrollWidth - box.clientWidth > 1 || box.scrollHeight - box.clientHeight > 1,
  );
}

/** Returns where to place a tooltip so it stays on the screen. */
export function placeTooltip(
  host: { left: number; right: number; top: number; bottom: number },
  bubble: { width: number; height: number },
  screen: { width: number; height: number },
  margin = NAS_TOOLTIP_MARGIN_PX,
): { left: number; top: number } {
  const center = (host.left + host.right) / 2;
  const left = Math.max(margin, Math.min(center - bubble.width / 2, screen.width - margin - bubble.width));
  const below = host.bottom + 6;
  const top = below + bubble.height <= screen.height - margin ? below : Math.max(margin, host.top - 6 - bubble.height);
  return { left: Math.round(left), top: Math.round(top) };
}

/**
 * What every tooltip in one application shares: the bubbles open now (the newest last) and the one Escape listener they share,
 * the one size observer every echoing host is watched by, the presses one host has already taken, and whether a key is moving
 * focus. Per application, so a server render and a test start from nothing.
 */
@Injectable({ providedIn: 'root' })
export class NasTooltipStack {
  /** The open bubbles, the newest last. */
  readonly open: NasTooltip[] = [];
  /**
   * A press one host has taken. The same pointer or contextmenu event bubbles through every tooltip host around the finger (a
   * badge with a tooltip inside a card with one); the innermost takes it, so a long press opens one bubble, never two.
   */
  readonly taken = new WeakSet<Event>();
  private listening: Document | null = null;
  private observer: { kind: typeof ResizeObserver; observer: ResizeObserver } | null = null;
  private readonly onResize = new WeakMap<Element, () => void>();
  /** The key pressed last, if it is one that moves focus: when it went down, and whether the focus it moves has landed. */
  private moving: { readonly key: KeyboardEvent; at: number; landed: boolean } | null = null;

  constructor() {
    const doc = inject(DOCUMENT);
    if (!doc.defaultView) return;
    const onKey = (event: KeyboardEvent) => {
      // A handler that hands the key on to its list sends a key of its own: the one the person pressed still counts.
      if (this.moving && this.heard(this.moving.key)) return;
      this.moving = FOCUS_KEYS.has(event.key) ? { key: event, at: Date.now(), landed: false } : null;
    };
    // Heard at the page, after every host on the way.
    const onLanded = () => {
      if (!this.moving) return;
      if (this.passing(this.moving.key)) this.moving.at = Date.now();
      else this.moving.landed = true;
    };
    inject(NgZone).runOutsideAngular(() => {
      doc.addEventListener('keydown', onKey, true);
      doc.addEventListener('focusin', onLanded);
    });
    inject(DestroyRef).onDestroy(() => {
      doc.removeEventListener('keydown', onKey, true);
      doc.removeEventListener('focusin', onLanded);
    });
  }

  /** Whether handlers are still hearing a key: the browser does its own part, a Tab's move among it, once they are done. */
  private heard(key: KeyboardEvent): boolean {
    return key.eventPhase !== key.NONE;
  }

  /**
   * Whether focus landing now is only on the way: a handler of a Tab moved it (a list that closes hands it to its trigger), and the
   * browser moves it on from there. A Tab a handler keeps for itself goes no further.
   */
  private passing(key: KeyboardEvent): boolean {
    return key.key === 'Tab' && this.heard(key) && !key.defaultPrevented;
  }

  /**
   * Whether the focus landing now was moved by a key that moves focus: by its handlers while they hear it, or by the first move after
   * them. The browser's `:focus-visible` cannot say: it matches after any key, an Enter that opened a dialog and an Escape that closed
   * one among them, and after a script that moves focus from one place it matched to another.
   */
  movedByKey(): boolean {
    const moving = this.moving;
    if (!moving || Date.now() - moving.at >= FOCUS_KEY_MS || this.passing(moving.key)) return false;
    return !moving.landed || this.heard(moving.key);
  }

  /**
   * Escape closes the newest bubble only, consumed before it closes it, so a modal dialog around the host keeps its form. A
   * control holding its own open popup (a picker's list opened after the bubble) keeps the key for it. A bubble is always first,
   * whatever opened since, so it is not one of the open layers, which close in their order.
   */
  private readonly onEscape = (event: KeyboardEvent): void => {
    const top = this.open[this.open.length - 1];
    if (event.key !== 'Escape' || !top || isComposing(event)) return;
    const target = event.target;
    if (target instanceof Element && !top.owns(target) && target.getAttribute('aria-expanded') === 'true') return;
    event.preventDefault();
    event.stopPropagation();
    top.close();
  };

  push(tooltip: NasTooltip, doc: Document): void {
    this.open.push(tooltip);
    if (!this.listening) {
      this.listening = doc;
      doc.addEventListener('keydown', this.onEscape, true);
    }
  }

  drop(tooltip: NasTooltip): void {
    const at = this.open.indexOf(tooltip);
    if (at >= 0) this.open.splice(at, 1);
    if (this.open.length === 0 && this.listening) {
      this.listening.removeEventListener('keydown', this.onEscape, true);
      this.listening = null;
    }
  }

  /** Watches a host's size; null where there is no `ResizeObserver` (a server render, jsdom): the text then reads "not cut". */
  watchSize(el: Element, measure: () => void): (() => void) | null {
    const Observer = el.ownerDocument.defaultView?.ResizeObserver;
    if (typeof Observer !== 'function') return null;
    if (this.observer?.kind !== Observer) {
      this.observer = {
        kind: Observer,
        observer: new Observer((entries) => entries.forEach((entry) => this.onResize.get(entry.target)?.())),
      };
    }
    const { observer } = this.observer;
    this.onResize.set(el, measure);
    observer.observe(el);
    return () => {
      observer.unobserve(el);
      this.onResize.delete(el);
    };
  }
}

/**
 * Shows a short explanation when the user hovers, focuses or taps an element.
 *
 * `[nasTooltip]="words"` — the words behind a badge, a glyph, a cut name or a figure, on every pointer, in a bubble
 * (`role="tooltip"`, plain text, its id added to the host's `aria-describedby` while open, never the host's name) in the browser's
 * top layer, inside the host's dialog when it has one, clamped to the screen:
 *   - on a fine pointer (a mouse) the bubble opens after `behavior.tooltipDelayMs` of hover, and the pointer may move onto it
 *     without it closing; with `provideUiKit({ behavior: { tooltip: 'title' } })` the words are the native `title` instead;
 *   - focus a key moved onto the host, or onto a control inside it, opens the bubble at once, in either mode: Tab, or the arrows,
 *     Home, End and the page keys of a list. Focus that came any other way opens nothing, so a dialog that opens on a host, or
 *     hands focus back to one as it closes, is not covered by its bubble;
 *   - on a coarse pointer (a touch screen, which shows no title) a tap, or Enter or Space once it has focus, opens it;
 *   - Escape closes the newest bubble first (a dialog around it closes on the next press); a tap or a press outside it, a scroll
 *     that moves its host or focus moving on closes it too;
 *   - words that change while the bubble is open change in it, and it closes once there are none;
 *   - `nasTooltipWhen="cut"` shows it only while the host's text is cut;
 *   - an empty value renders nothing at all.
 *
 * A host that is a control (a button, a link), or sits inside one, keeps its own tap and takes no tab stop of its own; a long press
 * shows its words, by two paths: a finger held still `NAS_LONG_PRESS_MS` on it (its own click is then swallowed once, so the press
 * never also presses the control), and the platform's `contextmenu`, whichever comes first. A tap, a scroll and a drag never open
 * it. Such a host carries `data-tooltip-press` on a touch screen, which the touch sheet uses to turn the platform's own callout
 * off. On a touch screen, and under a mouse in `bubble` mode, every host that speaks carries its words as its `aria-description` at
 * rest, until its open bubble describes it; words that are the host's own `aria-label` never describe it. A disabled button takes no
 * taps, so its reason rides a wrapper (`<span [nasTooltip]>`). Words that only repeat the host's own text (a cut name's) are a
 * target on a touch screen only while that text is cut.
 *
 * A tooltip on something that takes no focus repeats or explains what the page already shows; a fact found nowhere else takes
 * the tooltip button (`nas-tooltip-button`), which focus reaches.
 *
 * It opens one way: `open` (read-only), `show()`, `close()` and `toggle()`, with the `opened` and `closed` outputs.
 */
@Directive({
  selector: '[nasTooltip]',
  exportAs: 'nasTooltip',
  host: {
    '[attr.title]': 'title()',
    '[attr.tabindex]': 'tabbable() ? 0 : ownTabindex',
    '[attr.aria-description]': 'description()',
    '[attr.data-tooltip-press]': 'pressable() ? "" : null',
    '(click)': 'onTap($event)',
    '(keydown.enter)': 'onKey($event)',
    '(keydown.space)': 'onKey($event)',
    '(pointerdown)': 'onPointerDown($event)',
    '(contextmenu)': 'onLongPress($event)',
    '(focusout)': 'onFocusOut($event)',
    '(focusin)': 'onFocusIn()',
    '(pointerenter)': 'onPointerEnter($event)',
    '(pointerleave)': 'onPointerLeave($event)',
  },
})
export class NasTooltip {
  /** The text. Nothing shows if it's empty. @default '' */
  readonly nasTooltip = input<string | null | undefined>('');
  /** A description for screen readers, if it should be different from the tooltip. @default null */
  readonly nasTooltipDescription = input<string | null | undefined>(null);
  /** Shows the tooltip `always`, or only when the element's text is cut off. @default 'always' */
  readonly nasTooltipWhen = input<'always' | 'cut'>('always');
  /** Opens the tooltip when the element gets keyboard focus. @default true */
  readonly nasTooltipOnFocus = input(true, { transform: booleanAttribute });
  /** The tooltip opened. */
  readonly opened = output<void>();
  /** The tooltip closed. */
  readonly closed = output<void>();

  private readonly coarse = injectCoarsePointer();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly doc = inject(DOCUMENT);
  private readonly kit = inject(NAS_UI_KIT);
  private readonly stack = inject(NasTooltipStack);
  private readonly id = inject(NasIds).next('nas-tooltip');
  private bubble: HTMLElement | null = null;
  private readonly shown = signal(false);
  /** Whether the tooltip is open. */
  readonly open = this.shown.asReadonly();
  /** The tooltip's ID while it's open, or null. */
  readonly describedId = computed(() => (this.shown() ? this.id : null));
  private readonly unlisten: (() => void)[] = [];

  protected readonly words = computed(() => (this.nasTooltip() ?? '').trim());
  /**
   * Whether the host is a control, or sits inside one, as last read after a render: another directive may write what makes it one, as
   * a router link writes its address, after this one is made. A press asks again.
   */
  private readonly control = signal(isOrInsideControl(this.host.nativeElement));
  /** A host that sets its own tabindex keeps it on every pointer (read once, before this directive's binding writes it). */
  protected readonly ownTabindex = this.host.nativeElement.getAttribute('tabindex');
  /** Whether the host's text is clipped, measured after render and on every resize (a touch screen's echoed words only). */
  private readonly cut = signal(false);
  private unwatch: (() => void) | null = null;
  /** Under a mouse in `title` mode the words are the native title; in `bubble` mode, none. */
  protected readonly title = computed(() =>
    !this.coarse() && this.kit.behavior.tooltip === 'title' && this.words() ? this.words() : null,
  );
  /** How the open bubble was opened: a hover closes as the pointer leaves it; focus, a tap or `show()` do not. */
  private openedBy: 'hover' | 'other' = 'other';
  private hoverTimer: ReturnType<typeof setTimeout> | null = null;
  private leaveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // After a render, in a browser only (a server render runs no render hooks): the observer is never made at construction.
    afterRenderEffect(() => {
      this.control.set(isOrInsideControl(this.host.nativeElement));
      const echo = this.coarse() && !!this.words() && this.echoes();
      if (echo && !this.unwatch)
        this.unwatch = this.stack.watchSize(this.host.nativeElement, () => this.cut.set(textIsCut(this.host.nativeElement)));
      if (!echo) this.stopWatching();
      this.cut.set(echo && this.unwatch !== null && textIsCut(this.host.nativeElement));
    });
    // The open bubble says what the words are now.
    afterRenderEffect(() => {
      const words = this.words();
      if (!this.shown() || !this.bubble || this.bubble.textContent === words) return;
      if (words) {
        this.bubble.textContent = words;
        this.place(this.bubble);
      } else untracked(() => this.close());
    });
    inject(DestroyRef).onDestroy(() => {
      this.stopHover();
      this.endPress();
      this.disarmClick();
      this.remove();
      this.stopWatching();
    });
  }

  /** Whether an element belongs to this tooltip. */
  owns(element: Element): boolean {
    return this.host.nativeElement === element || (this.bubble?.contains(element) ?? false);
  }

  /** The words only repeat the host's own text: a cut name's tooltip, which says nothing while the name is whole. */
  private echoes(): boolean {
    return ownText(this.host.nativeElement) === this.words().replace(/\s+/g, ' ');
  }

  /** The words are the host's own name (`aria-label`), which a screen reader says already: they never describe it too. */
  private nameHost(): boolean {
    const name = (this.host.nativeElement.getAttribute('aria-label') ?? '').replace(/\s+/g, ' ').trim();
    return !!name && name === this.words().replace(/\s+/g, ' ');
  }

  /** On a touch screen the words say something the screen does not: they differ from the host's text, or it is cut. */
  private speaks(): boolean {
    return this.coarse() && !!this.words() && (!this.echoes() || this.cut());
  }

  protected tabbable(): boolean {
    return this.speaks() && !this.control() && this.ownTabindex === null;
  }

  /**
   * The words reach a screen reader at rest: on a touch screen, and under a mouse in `bubble` mode (where there is no title), until
   * the open bubble describes the host itself. In `title` mode a mouse has the title. A host's own description wins, and words that
   * are the host's name are no description.
   */
  protected description(): string | null {
    const own = (this.nasTooltipDescription() ?? '').trim();
    if (own) return own;
    if (this.nameHost()) return null;
    if (this.coarse()) return this.speaks() ? this.words() : null;
    return this.kit.behavior.tooltip === 'bubble' && !!this.words() && !this.echoes() && !this.shown() ? this.words() : null;
  }

  /** Whether the words may show now: always, or only while the host's text is cut (`cut`, and words that repeat that text). */
  private showsNow(): boolean {
    if (!this.words()) return false;
    // Words that only repeat the host's own text say something only while that text is cut.
    const onlyWhenCut = this.nasTooltipWhen() === 'cut' || this.echoes();
    return !onlyWhenCut || textIsCut(this.host.nativeElement);
  }

  /**
   * Focus a key moved onto the host, or onto a control inside it, shows the bubble at once, in either mode: a person who reaches it
   * by keyboard reads its words as a mouse would. A focus a pointer or a script gave opens nothing.
   */
  protected onFocusIn(): void {
    if (this.bubble || !this.nasTooltipOnFocus() || !this.stack.movedByKey() || !this.showsNow()) return;
    this.openedBy = 'other';
    this.show();
  }

  /** In `bubble` mode a mouse resting on the host shows the bubble after the kit's delay. */
  protected onPointerEnter(event: PointerEvent): void {
    if (event.pointerType === 'touch' || this.coarse() || this.kit.behavior.tooltip !== 'bubble') return;
    this.cancelLeave();
    if (this.bubble || this.hoverTimer || !this.showsNow()) return;
    this.hoverTimer = setTimeout(() => {
      this.hoverTimer = null;
      if (this.bubble || !this.showsNow()) return;
      this.show();
      this.openedBy = 'hover';
    }, this.kit.behavior.tooltipDelayMs);
  }

  /** The pointer leaves the host: a hover's bubble closes, unless the pointer goes onto the bubble itself. */
  protected onPointerLeave(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    if (this.hoverTimer) clearTimeout(this.hoverTimer);
    this.hoverTimer = null;
    this.leaveSoon();
  }

  /** A hover's bubble closes a moment after the pointer leaves the host and the bubble, so the pointer can cross onto it. */
  private leaveSoon(): void {
    if (!this.bubble || this.openedBy !== 'hover') return;
    this.cancelLeave();
    this.leaveTimer = setTimeout(() => {
      this.leaveTimer = null;
      this.close();
    }, LEAVE_MS);
  }

  private cancelLeave(): void {
    if (this.leaveTimer) clearTimeout(this.leaveTimer);
    this.leaveTimer = null;
  }

  private stopHover(): void {
    if (this.hoverTimer) clearTimeout(this.hoverTimer);
    this.hoverTimer = null;
    this.cancelLeave();
  }

  private stopWatching(): void {
    this.unwatch?.();
    this.unwatch = null;
  }

  /** Whether a press here is a control's: the host's own, its ancestor's, or that of a control inside it. */
  private pressesControl(event: Event): boolean {
    return isOrInsideControl(this.host.nativeElement) || controlInside(this.host.nativeElement, event) !== null;
  }

  protected onTap(event: Event): void {
    if (!this.speaks() || this.pressesControl(event)) return;
    event.stopPropagation(); // the tooltip is the tap's whole meaning here: a row behind it does not toggle
    this.toggle();
  }

  protected onKey(event: Event): void {
    if (!this.speaks() || this.pressesControl(event)) return;
    event.preventDefault();
    this.toggle();
  }

  /**
   * Focus moved on from the host to something else (a Tab, a press on another control): its bubble closes, so a bubble never
   * outlives its host's turn and never holds Escape from the popup focus went to. Focus going nowhere is no move.
   */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;
    if (!this.bubble || !(next instanceof Node)) return;
    if (!this.host.nativeElement.contains(next) && !this.bubble.contains(next)) this.close();
  }

  /** A control whose words a long press shows, on a touch screen: it speaks, and its tap is the control's. */
  protected pressable(): boolean {
    return this.speaks() && this.control();
  }

  /** Whether a finger here is on a control whose words a long press shows: the host itself, or a control inside it. */
  private pressableAt(event: Event): boolean {
    return this.speaks() && this.pressesControl(event);
  }

  /** The finger on a control that speaks: held still `NAS_LONG_PRESS_MS`, its words show. A lift, a drift or a scroll first is no press. */
  private press: { fired: boolean; stop: () => void } | null = null;

  protected onPointerDown(down: Event): void {
    const event = down as PointerEvent;
    if (event.pointerType !== 'touch' || !this.pressableAt(event) || this.stack.taken.has(event)) return;
    this.stack.taken.add(event);
    this.endPress();
    const { clientX: x, clientY: y, pointerId: id } = event;
    const press = { fired: false, stop: () => undefined as void };
    const timer = setTimeout(() => {
      press.fired = true;
      this.longPressed(false);
    }, NAS_LONG_PRESS_MS);
    const drift = (e: Event) => {
      const p = e as PointerEvent;
      if (!press.fired && p.pointerId === id && Math.hypot(p.clientX - x, p.clientY - y) > NAS_LONG_PRESS_SLOP_PX) this.endPress();
    };
    const lift = (e: Event) => {
      if ((e as PointerEvent).pointerId !== id) return;
      const fired = press.fired;
      this.endPress();
      if (fired) this.expireClick(); // the lift brings the press's own click: it may come, briefly
    };
    const scrolled = (e: Event) => {
      if (!press.fired && this.movedBy(e)) this.endPress();
    };
    const on: [string, EventListener][] = [
      ['pointermove', drift],
      ['pointerup', lift],
      ['pointercancel', lift],
      ['scroll', scrolled],
    ];
    for (const [type, listener] of on) this.doc.addEventListener(type, listener, true);
    press.stop = () => {
      clearTimeout(timer);
      for (const [type, listener] of on) this.doc.removeEventListener(type, listener, true);
    };
    this.press = press;
  }

  /** The platform's long press (a `contextmenu` from a finger, or a right-click on a touch screen): the same words, opened once. */
  protected onLongPress(event: Event): void {
    if (!this.pressableAt(event) || this.stack.taken.has(event)) return;
    // Something else took the press, a right-click menu on the same element: no words show beside what it opened.
    if (event.defaultPrevented) {
      if (this.press?.fired) this.close();
      else this.endPress();
      return;
    }
    this.stack.taken.add(event);
    event.preventDefault();
    const press = this.press;
    if (press && !press.fired) {
      // The platform's press came first, the finger still down: the timer has nothing left to do, and the lift starts the
      // click's window.
      press.fired = true;
    }
    this.longPressed(press === null);
  }

  private endPress(): void {
    this.press?.stop();
    this.press = null;
  }

  /** The words show, and the one click the long press brings is swallowed: it showed the words, so it presses nothing. */
  private longPressed(lifted: boolean): void {
    this.show();
    this.armClick();
    if (lifted) this.expireClick();
  }

  /** The one-shot capture listener that eats the long press's click; gone after one click, a new press, or its window. */
  private clickGuard: { off: () => void; expire: () => void } | null = null;

  private armClick(): void {
    if (this.clickGuard) return;
    const host = this.host.nativeElement;
    let expiry: ReturnType<typeof setTimeout> | null = null;
    const click = (e: Event) => {
      this.disarmClick();
      if (!host.contains(e.target as Node | null)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const fresh = () => this.disarmClick(); // a new finger down is a new gesture: its click is its own
    this.doc.addEventListener('click', click, true);
    this.doc.addEventListener('pointerdown', fresh, true);
    this.clickGuard = {
      off: () => {
        if (expiry !== null) clearTimeout(expiry);
        this.doc.removeEventListener('click', click, true);
        this.doc.removeEventListener('pointerdown', fresh, true);
      },
      expire: () => {
        if (expiry !== null) clearTimeout(expiry);
        expiry = setTimeout(() => this.disarmClick(), NAS_LONG_PRESS_CLICK_MS);
      },
    };
  }

  private expireClick(): void {
    this.clickGuard?.expire();
  }

  private disarmClick(): void {
    this.clickGuard?.off();
    this.clickGuard = null;
  }

  /** Opens or closes the tooltip. */
  toggle(): void {
    if (this.bubble) this.close();
    else this.show();
  }

  /** Opens the tooltip. */
  show(): void {
    if (this.bubble || !this.words()) return;
    const bubble = this.doc.createElement('div');
    bubble.id = this.id;
    bubble.className = ['nas-float', this.kit.looks.tooltip, this.kit.looks.floating].filter(Boolean).join(' ');
    bubble.setAttribute('role', 'tooltip');
    bubble.setAttribute('data-part', 'tooltip');
    bubble.textContent = this.words();
    // It takes the pointer wherever it is drawn: a side panel beside the page lets the pointer through its own dialog.
    bubble.style.cssText = `position:fixed;inset:auto;margin:0;pointer-events:auto;max-width:calc(100vw - ${2 * NAS_TOOLTIP_MARGIN_PX}px);z-index:var(--nas-z-popover, 90);visibility:hidden`;
    // The top layer (the popover attribute) puts it over everything; where the browser has none it is a fixed box. It goes inside
    // the host's open dialog when it has one, since everything outside an open modal dialog is inert (a pointer could not rest on it).
    if ('popover' in bubble) bubble.setAttribute('popover', 'manual');
    const dialog = this.host.nativeElement.closest('dialog');
    (dialog?.hasAttribute('open') ? dialog : this.doc.body).appendChild(bubble);
    bubble.addEventListener('pointerenter', () => this.cancelLeave());
    bubble.addEventListener('pointerleave', () => this.leaveSoon());
    try {
      (bubble as HTMLElement & { showPopover?: () => void }).showPopover?.();
    } catch {
      /* no top layer here: the fixed box stands */
    }
    this.place(bubble);
    bubble.style.visibility = '';
    if (!this.nameHost()) addAriaIds(this.host.nativeElement, 'aria-describedby', [this.id]);
    this.bubble = bubble;
    this.shown.set(true);
    this.opened.emit();

    // A tap anywhere else, a scroll that moves the host or Escape closes it (Escape the newest bubble's alone).
    const outside = (e: Event) => {
      const target = e.target as Node | null;
      if (target && !this.host.nativeElement.contains(target) && !bubble.contains(target)) this.close();
    };
    const scrolled = (e: Event) => {
      if (this.movedBy(e)) this.close();
    };
    this.doc.addEventListener('pointerdown', outside, true);
    this.doc.addEventListener('scroll', scrolled, true);
    this.unlisten.push(
      () => this.doc.removeEventListener('pointerdown', outside, true),
      () => this.doc.removeEventListener('scroll', scrolled, true),
    );
    this.stack.push(this, this.doc);
  }

  /** Puts the bubble beside its host, inside the screen, at the size its words take. */
  private place(bubble: HTMLElement): void {
    bubble.style.inset = 'auto';
    const view = this.doc.defaultView;
    const { left, top } = placeTooltip(
      this.host.nativeElement.getBoundingClientRect(),
      { width: bubble.offsetWidth, height: bubble.offsetHeight },
      { width: view?.innerWidth ?? 1280, height: view?.innerHeight ?? 800 },
    );
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
  }

  /** Whether a scroll moved the host: the page's, or a scroll area's around it. One elsewhere (a log following its end) moved nothing here. */
  private movedBy(scroll: Event): boolean {
    return scroll.target instanceof Node && scroll.target.contains(this.host.nativeElement);
  }

  /** Closes the tooltip. */
  close(): void {
    if (!this.remove()) return;
    this.closed.emit();
  }

  /** The bubble off the screen, its listeners gone; false when there was none. Said by `close()`, silent on destroy. */
  private remove(): boolean {
    if (!this.bubble) return false;
    this.cancelLeave();
    this.openedBy = 'other';
    for (const off of this.unlisten.splice(0)) off();
    this.stack.drop(this);
    try {
      (this.bubble as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
    } catch {
      /* not in the top layer: removing it is enough */
    }
    this.bubble.remove();
    this.bubble = null;
    removeAriaIds(this.host.nativeElement, 'aria-describedby', [this.id]);
    this.shown.set(false);
    return true;
  }
}

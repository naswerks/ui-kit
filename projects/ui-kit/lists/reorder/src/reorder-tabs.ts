import { createDragRef, type DragRef } from '@angular/cdk/drag-drop';
import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  ViewContainerRef,
  afterNextRender,
  afterRenderEffect,
  inject,
  output,
  untracked,
} from '@angular/core';
import { NasIds, addAriaIds, testIdOf, ɵinjectWords as injectWords, ɵLazyMenu as LazyMenu } from '@naswerks/ui-kit/core';
import type { NasListPoint, NasMenuItem, ɵActionsRequest as ActionsRequest } from '@naswerks/ui-kit/forms/common';
import { NasTabs } from '@naswerks/ui-kit/tabs';

/** A moved tab, with its old and new position. */
export interface NasTabMoved {
  readonly id: string;
  readonly from: number;
  readonly to: number;
}

/**
 * How long a finger rests on a tab before a move drags it, in milliseconds: a swipe that starts on a tab scrolls the row or the
 * page, as it does anywhere else. A mouse drags at once.
 */
const TOUCH_DELAY_MS = 250;

/** How long a finger rests on a tab, without moving, before the menu of moves opens, in milliseconds. */
const TOUCH_MENU_MS = 500;

/** How far a resting finger may wander and still be resting, in pixels. */
const TOUCH_SLOP_PX = 10;

/** The status the directive speaks through, and the instructions that describe each tab: visually hidden. */
const SAID_CLASS = 'sr-only';

/**
 * Lets users reorder the tabs of `nas-tabs`.
 *
 * The row's tabs
 * are the host's: `moved` says which tab went where, and the host writes its new order (and saves it, if it keeps one). It drags each
 * tab by its hook, `data-part="tab"`. A right-click on a tab, Shift+F10, or a finger that rests on it opens a menu that moves the tab
 * left, right, to the start or to the end, so a tab moves without a drag too.
 */
@Directive({
  selector: 'nas-tabs[nasReorderTabs]',
  host: {
    '(keydown)': 'onKeydown($event)',
    '(contextmenu)': 'onContextMenu($event)',
    '(pointerdown)': 'onPointerDown($event)',
    '(pointermove)': 'onPointerMove($event)',
    '(pointerup)': 'endRest()',
    '(pointercancel)': 'endRest()',
  },
})
export class NasReorderTabs {
  /** The user moved a tab. */
  readonly moved = output<NasTabMoved>();

  private readonly tabs = inject(NasTabs);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly doc = inject(DOCUMENT);
  private readonly words = injectWords('reorder', {
    handle: (item) => `Move ${item}`,
    moved: (item, place, count) => `${item} moved to ${place} of ${count}`,
    tabInstructions: 'Alt+Shift+Left or Right moves the tab.',
    moveLeft: 'Move left',
    moveRight: 'Move right',
    moveToStart: 'Move to start',
    moveToEnd: 'Move to end',
  });
  /** The instructions' id, from the kit's generator, so a server render and its client agree on it. */
  private readonly ownId = inject(NasIds).next('nas-reorder-tabs');
  private readonly hintId = `${this.ownId}-hint`;
  /** The menu of moves a tab opens. */
  private readonly menu = new LazyMenu<ActionsRequest, NasMenuItem>(
    () => import('@naswerks/ui-kit/forms/common').then((entry) => entry.ɵActionsAt),
    inject(ViewContainerRef),
  );
  /** A finger resting on a tab: where it went down, and the timer that opens the menu. */
  private rest: { readonly x: number; readonly y: number; readonly timer: ReturnType<typeof setTimeout> } | null = null;
  private drags: DragRef[] = [];
  private said: HTMLElement | null = null;
  private hint: HTMLElement | null = null;

  constructor() {
    // The tabs drawn change with the host's list: each drawn tab gets its drag again.
    afterRenderEffect(() => {
      this.tabs.tabs();
      untracked(() => this.attach());
    });
    inject(DestroyRef).onDestroy(() => {
      this.endRest();
      this.menu.remove();
      this.detach();
      this.said?.remove();
      this.hint?.remove();
    });
  }

  private buttons(): HTMLElement[] {
    return [...this.host.querySelectorAll<HTMLElement>('[role="tablist"] > [data-part="tab"]')];
  }

  private rtl(): boolean {
    return this.doc.defaultView?.getComputedStyle(this.host).direction === 'rtl';
  }

  private attach(): void {
    this.detach();
    this.ensureStatus();
    this.describe();
    const buttons = this.buttons();
    this.drags = buttons.map((button) => {
      addAriaIds(button, 'aria-describedby', [this.hintId]);
      const drag = createDragRef(this.injector, button);
      drag.lockAxis = 'x';
      drag.dragStartDelay = { touch: TOUCH_DELAY_MS, mouse: 0 };
      drag.started.subscribe(() => {
        this.endRest();
        this.menu.remove();
      });
      drag.ended.subscribe(({ dropPoint }) => {
        const from = this.buttons().indexOf(button);
        drag.reset();
        const to = this.placeAt(dropPoint.x, button);
        if (from >= 0 && to !== from) this.move(from, to, false);
      });
      return drag;
    });
  }

  private detach(): void {
    for (const drag of this.drags) drag.dispose();
    this.drags = [];
  }

  /** The place a tab dropped at a point takes: after every other tab whose middle the point has passed, in the reading direction. */
  private placeAt(x: number, moving: HTMLElement): number {
    const rtl = this.rtl();
    return this.buttons()
      .filter((button) => button !== moving)
      .filter((button) => {
        const box = button.getBoundingClientRect();
        const middle = box.left + box.width / 2;
        return rtl ? x < middle : x > middle;
      }).length;
  }

  private tabAt(target: EventTarget | null): HTMLElement | null {
    return (target as Element | null)?.closest?.<HTMLElement>('[data-part="tab"]') ?? null;
  }

  /** A right-click on a tab opens its menu of moves at the pointer; the keyboard's context menu key, at the tab's corner. */
  protected onContextMenu(event: MouseEvent): void {
    const button = this.tabAt(event.target);
    if (event.defaultPrevented || !button) return;
    event.preventDefault();
    const fromKeyboard = event.button !== 2 && event.clientX === 0 && event.clientY === 0;
    this.showMoves(button, fromKeyboard ? undefined : { x: event.clientX, y: event.clientY });
  }

  /** A finger that goes down on a tab and rests there opens the menu of moves, as a right-click does. */
  protected onPointerDown(event: PointerEvent): void {
    this.endRest();
    const button = this.tabAt(event.target);
    if (event.pointerType !== 'touch' || !button) return;
    const at = { x: event.clientX, y: event.clientY };
    const timer = setTimeout(() => {
      this.rest = null;
      this.showMoves(button, at);
    }, TOUCH_MENU_MS);
    this.rest = { ...at, timer };
  }

  protected onPointerMove(event: PointerEvent): void {
    const rest = this.rest;
    if (rest && Math.hypot(event.clientX - rest.x, event.clientY - rest.y) > TOUCH_SLOP_PX) this.endRest();
  }

  protected endRest(): void {
    if (this.rest) clearTimeout(this.rest.timer);
    this.rest = null;
  }

  /** The moves a tab can make, in a menu at a point or at the tab's corner. While it is open, no drag begins. */
  private showMoves(button: HTMLElement, at?: NasListPoint): void {
    const buttons = this.buttons();
    const from = buttons.indexOf(button);
    const tab = this.tabs.tabs()[from];
    if (from < 0 || !tab || this.menu.open) return;
    const last = buttons.length - 1;
    const toward = this.rtl() ? -1 : 1;
    const to: Readonly<Record<string, number>> = { left: from - toward, right: from + toward, start: 0, end: last };
    const can = (place: number): boolean => place >= 0 && place <= last && place !== from;
    const items: NasMenuItem[] = [
      { id: 'left', label: this.words.moveLeft, disabled: !can(to['left']!) },
      { id: 'right', label: this.words.moveRight, disabled: !can(to['right']!), separator: true },
      { id: 'start', label: this.words.moveToStart, disabled: !can(0) },
      { id: 'end', label: this.words.moveToEnd, disabled: !can(last) },
    ];
    // A finger still down on the tab must not drag it from under the menu: the delay holds every drag off until the menu is gone.
    for (const drag of this.drags) drag.dragStartDelay = { touch: Number.MAX_SAFE_INTEGER, mouse: Number.MAX_SAFE_INTEGER };
    const close = (refocus: boolean): void => {
      this.menu.remove();
      for (const drag of this.drags) drag.dragStartDelay = { touch: TOUCH_DELAY_MS, mouse: 0 };
      if (refocus) button.focus({ preventScroll: true });
    };
    void this.menu.show({
      host: button,
      at,
      items,
      listId: `${this.ownId}-moves`,
      label: this.words.handle(tab.label),
      part: 'tab-moves',
      testId: testIdOf(this.tabs.testId(), 'moves'),
      run: (move) => {
        close(false);
        const place = to[move.id];
        if (place !== undefined && can(place)) this.move(from, place, true);
        else button.focus({ preventScroll: true });
      },
      dismiss: (why) => close(why !== 'outside'),
    });
  }

  /**
   * Alt with Shift and the arrow toward the line's start or end moves the focused tab one place. Shift+F10 opens the menu of moves,
   * where the platform sends no context-menu event for it.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'F10' && event.shiftKey) {
      const tab = this.tabAt(event.target);
      if (!tab) return;
      event.preventDefault();
      event.stopPropagation();
      this.showMoves(tab);
      return;
    }
    if (!event.altKey || !event.shiftKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return;
    const button = (event.target as Element | null)?.closest<HTMLElement>('[data-part="tab"]');
    const from = button ? this.buttons().indexOf(button) : -1;
    if (from < 0) return;
    event.preventDefault();
    event.stopPropagation();
    const forward = (event.key === 'ArrowRight') !== this.rtl();
    const to = from + (forward ? 1 : -1);
    if (to < 0 || to >= this.buttons().length) return;
    this.move(from, to, true);
  }

  private move(from: number, to: number, refocus: boolean): void {
    const tab = this.tabs.tabs()[from];
    if (!tab) return;
    this.moved.emit({ id: tab.id, from, to });
    this.say(this.words.moved(tab.label, to + 1, this.tabs.tabs().length));
    if (refocus)
      afterNextRender(() => this.host.querySelector<HTMLElement>(`[data-part="tab"][data-tab="${CSS.escape(tab.id)}"]`)?.focus(), {
        injector: this.injector,
      });
  }

  /** The directive's own status, on the page before it speaks: a status says only what changes after it is there. */
  private ensureStatus(): void {
    if (this.said) return;
    this.said = this.doc.createElement('div');
    this.said.setAttribute('role', 'status');
    this.said.setAttribute('data-part', 'reorder-tabs-said');
    this.said.className = SAID_CLASS;
    this.host.appendChild(this.said);
  }

  /** How to move a tab, on the page for every tab to be described by: a screen reader says it after the tab's name. */
  private describe(): void {
    if (!this.hint) {
      this.hint = this.doc.createElement('p');
      this.hint.id = this.hintId;
      this.hint.className = SAID_CLASS;
      this.host.appendChild(this.hint);
    }
    this.hint.textContent = this.words.tabInstructions;
  }

  private say(words: string): void {
    this.ensureStatus();
    this.said!.textContent = words;
  }
}

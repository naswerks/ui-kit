import { createDragRef, type DragRef } from '@angular/cdk/drag-drop';
import { DOCUMENT } from '@angular/common';
import { DestroyRef, Directive, ElementRef, Injector, afterNextRender, afterRenderEffect, inject, output, untracked } from '@angular/core';
import { NasIds, addAriaIds, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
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

/** The status the directive speaks through, and the instructions that describe each tab: visually hidden. */
const SAID_CLASS = 'sr-only';

/**
 * Lets users reorder the tabs of `nas-tabs`.
 *
 * The row's tabs
 * are the host's: `moved` says which tab went where, and the host writes its new order (and saves it, if it keeps one). It drags each
 * tab by its hook, `data-part="tab"`.
 */
@Directive({
  selector: 'nas-tabs[nasReorderTabs]',
  host: { '(keydown)': 'onKeydown($event)' },
})
export class NasReorderTabs {
  /** The user moved a tab. */
  readonly moved = output<NasTabMoved>();

  private readonly tabs = inject(NasTabs);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly doc = inject(DOCUMENT);
  private readonly words = injectWords('reorder', {
    moved: (item, place, count) => `${item} moved to ${place} of ${count}`,
    tabInstructions: 'Alt+Shift+Left or Right moves the tab.',
  });
  /** The instructions' id, from the kit's generator, so a server render and its client agree on it. */
  private readonly hintId = `${inject(NasIds).next('nas-reorder-tabs')}-hint`;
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

  /** Alt with Shift and the arrow toward the line's start or end moves the focused tab one place. */
  protected onKeydown(event: KeyboardEvent): void {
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

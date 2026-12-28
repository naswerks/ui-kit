import type { ComponentRef, ViewContainerRef } from '@angular/core';
import { NasListPanel, type NasListDismiss, type NasListPoint, type NasListWidth } from './list-panel';
import type { NasMenuItem } from './menu-item';

/** What a menu opened from code is given: the element it belongs to, where it opens, its items, its names and who hears it. */
export interface ActionsRequest {
  /** The element the menu belongs to: inside an open dialog the menu is drawn in the dialog. */
  readonly host: HTMLElement;
  /** A point on the page. With none, the menu opens at the host's corner. */
  readonly at?: NasListPoint;
  readonly items: readonly NasMenuItem[];
  readonly listId: string;
  readonly label: string | null;
  readonly part: string;
  readonly testId: string | null;
  readonly width?: NasListWidth;
  /** An item was run. The menu stays open until it is removed. */
  readonly run: (item: NasMenuItem) => void;
  /** A checkbox or radio item was changed with Space. */
  readonly ticked?: (item: NasMenuItem) => void;
  /** Escape, Tab, a press outside or the overlay leaving asked for it to close. */
  readonly dismiss: (why: NasListDismiss) => void;
}

/**
 * A menu of items opened from code, at a point or at the corner of the element it belongs to: what a right-click opens, and what a
 * handle that can be dragged opens on a click. It holds one menu, and `show` replaces the one that is open.
 */
export class ActionsAt {
  private panel: ComponentRef<NasListPanel> | null = null;

  constructor(private readonly container: ViewContainerRef) {}

  /** Whether a menu is open. */
  get open(): boolean {
    return this.panel !== null;
  }

  show(request: ActionsRequest): void {
    this.remove();
    const box = request.host.getBoundingClientRect();
    const panel = this.container.createComponent(NasListPanel);
    panel.setInput('at', request.at ?? { x: Math.round(box.left), y: Math.round(box.bottom) });
    panel.setInput('open', true);
    panel.setInput('within', request.host);
    panel.setInput('width', request.width ?? '12rem');
    panel.setInput('listId', request.listId);
    panel.setInput('label', request.label);
    panel.setInput('part', request.part);
    panel.setInput('testId', request.testId);
    panel.setInput('actions', request.items);
    panel.instance.run.subscribe(request.run);
    panel.instance.ticked.subscribe((item) => request.ticked?.(item));
    panel.instance.dismiss.subscribe(request.dismiss);
    this.panel = panel;
  }

  /** Draws new items in the open menu: a choice ticked, a move that can no longer be made. */
  items(items: readonly NasMenuItem[]): void {
    this.panel?.setInput('actions', items);
  }

  /** Takes the menu away, and answers whether one was open. */
  remove(): boolean {
    const panel = this.panel;
    if (!panel) return false;
    // Taken off first: closing the overlay asks to close again, which finds nothing left to do.
    this.panel = null;
    panel.instance.closeNow();
    panel.destroy();
    return true;
  }
}

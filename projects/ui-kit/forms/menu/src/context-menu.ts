import {
  ComponentRef,
  DestroyRef,
  Directive,
  ElementRef,
  ViewContainerRef,
  booleanAttribute,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NasIds } from '@naswerks/ui-kit/core';
import { NasListPanel, type NasListDismiss, type NasMenuItem } from '@naswerks/ui-kit/forms/common';

/**
 * Opens a menu when the user right-clicks the element.
 *
 * The same items as `nas-menu`, icons and submenus included; inside a dialog
 * it opens inside the dialog, and on a host inside another host only the inner one's opens. `picked` emits the item's id; focus goes
 * back to the host as it closes.
 *
 * It opens one way: `open` (read-only), `show()` and `close()`, with the `opened` and `closed` outputs.
 */
@Directive({
  selector: '[nasContextMenu]',
  exportAs: 'nasContextMenu',
  host: { '(contextmenu)': 'onContextMenu($event)', '(keydown)': 'onKeydown($event)' },
})
export class NasContextMenu {
  /** The items. */
  readonly nasContextMenu = input.required<readonly NasMenuItem[]>();
  /** A name for the menu, for screen readers. @default null */
  readonly nasContextMenuLabel = input<string | null>(null);
  /** The test ID. The menu is `{id}-panel` and an item is `{id}-option-{item id}`. @default null */
  readonly nasContextMenuTestId = input<string | null>(null);
  /** Turns the menu off and shows the browser's own. @default false */
  readonly nasContextMenuDisabled = input(false, { transform: booleanAttribute });
  /** The user picked an item. Returns its ID. */
  readonly picked = output<string>();
  /** The menu opened. */
  readonly opened = output<void>();
  /** The menu closed. */
  readonly closed = output<void>();

  private readonly shown = signal(false);
  /** Whether the menu is open. */
  readonly open = this.shown.asReadonly();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly container = inject(ViewContainerRef);
  private readonly listId = inject(NasIds).next('nas-context-menu');
  private panel: ComponentRef<NasListPanel> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.remove());
    // Items handed anew while the menu is open (a choice ticked) are drawn in it.
    effect(() => {
      const items = this.nasContextMenu();
      this.panel?.setInput('actions', items);
    });
  }

  /** Opens the menu at a point, or at the corner of the element. */
  show(at?: { x: number; y: number }): void {
    if (this.nasContextMenuDisabled() || this.nasContextMenu().length === 0) return;
    this.remove();
    const box = this.host.getBoundingClientRect();
    const point = at ?? { x: Math.round(box.left), y: Math.round(box.bottom) };
    const panel = this.container.createComponent(NasListPanel);
    panel.setInput('at', point);
    panel.setInput('open', true);
    panel.setInput('within', this.host);
    panel.setInput('width', '12rem');
    panel.setInput('listId', this.listId);
    panel.setInput('label', this.nasContextMenuLabel());
    panel.setInput('part', 'context-menu');
    panel.setInput('testId', this.nasContextMenuTestId());
    panel.setInput('actions', this.nasContextMenu());
    panel.instance.run.subscribe((item) => {
      this.close(true);
      this.picked.emit(item.id);
    });
    panel.instance.ticked.subscribe((item) => this.picked.emit(item.id));
    panel.instance.dismiss.subscribe((why: NasListDismiss) => this.close(why !== 'outside'));
    this.panel = panel;
    this.shown.set(true);
    this.opened.emit();
  }

  /** Closes the menu. */
  close(refocus = true): void {
    if (!this.remove()) return;
    if (refocus) this.host.focus({ preventScroll: true });
    this.closed.emit();
  }

  /** A right-click opens the menu at the pointer; a keyboard's context menu (no pointer) at the host's corner. */
  protected onContextMenu(event: MouseEvent): void {
    // Something inside the host has used the press: a long press that showed a control's tooltip.
    if (event.defaultPrevented || this.nasContextMenuDisabled() || this.nasContextMenu().length === 0) return;
    event.preventDefault();
    // A host around this one keeps its own menu shut.
    event.stopPropagation();
    const fromKeyboard = event.button !== 2 && event.clientX === 0 && event.clientY === 0;
    this.show(fromKeyboard ? undefined : { x: event.clientX, y: event.clientY });
  }

  /** Shift+F10 opens it too, where the platform sends no context-menu event. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'F10' || !event.shiftKey || this.nasContextMenuDisabled() || this.nasContextMenu().length === 0) return;
    event.preventDefault();
    event.stopPropagation();
    this.show();
  }

  private remove(): boolean {
    const panel = this.panel;
    if (!panel) return false;
    // Taken off first: closing the overlay asks to close again, which finds nothing left to do.
    this.panel = null;
    this.shown.set(false);
    panel.instance.closeNow();
    panel.destroy();
    return true;
  }
}

import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import { Menu, MenuItem } from '@angular/aria/menu';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  Injector,
  TemplateRef,
  afterRenderEffect,
  computed,
  forwardRef,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';
import { Router, RouterLink, type UrlTree } from '@angular/router';
import { NasGlyph, NasTestId, testIdKey, testIdOf } from '@naswerks/ui-kit/core';
import { LIST_HEADING_CLASS, LIST_ROW_CLASS, runsByGroup } from '../option/option';
import type { NasRowContext } from '../row/row';
import type { NasMenuItem } from './menu-item';

/** A submenu keeps this far from every edge of the screen, as the list panel does. */
const EDGE_PX = 8;

/** The list panel's classes a submenu leaves off: they would show it while closed and stretch it to the screen's width. */
const PANEL_ONLY = new Set(['block', 'w-full']);

/** Within this long of a letter, Space is the next letter of a label being typed, as the engine's typeahead reads it. */
const TYPEAHEAD_MS = 500;

/** The rows of one menu, never those of a submenu inside it. */
function rowsOf(menu: Element): HTMLElement[] {
  return [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')].filter((row) => row.closest('[role="menu"]') === menu);
}

/**
 * One level of a menu's items, on `@angular/aria`'s menu: each item a row that runs its action, follows its link, shows its choice, or
 * opens its submenu (its own `ngMenu`, drawn in the top layer beside its item and placed inside whatever its item sits in, so a menu
 * in a dialog stays in the dialog). Items with the same `group` sit under its heading, and a rule follows an item with a `separator`.
 * The arrows, the letters, Home and End, the submenus by keyboard and by hover, and a pick closing every menu are the engine's;
 * Escape in a submenu closes that submenu alone and hands focus back to its item.
 */
@Component({
  selector: 'nas-menu-items',
  imports: [Menu, MenuItem, NasGlyph, NasTestId, NgTemplateOutlet, RouterLink, forwardRef(() => NasSubmenu)],
  templateUrl: './menu-items.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', role: 'none', '(keydown)': 'onKeydown($event)' },
})
export class NasMenuItems {
  /** The items of this level. */
  readonly items = input.required<readonly NasMenuItem[]>();
  /**
   * The menu's test id: each item is `{id}-option-{item id}`, a submenu `{id}-panel-{item id}`.
   * @default null
   */
  readonly testId = input<string | null>(null);
  /**
   * The opener's row template, drawn inside each item.
   * @default null
   */
  readonly row = input<TemplateRef<NasRowContext<unknown>> | null>(null);
  /**
   * The surface's classes, which a submenu wears too.
   * @default ''
   */
  readonly panelClass = input<string>('');
  /**
   * The item whose submenu this level is, or null at the top.
   * @default null
   */
  readonly parentItem = input<MenuItem<string> | null>(null);
  /** A checkbox or radio item, here or in a submenu, was pressed with Space: the menu stays open. */
  readonly ticked = output<NasMenuItem>();

  protected readonly rowClass = LIST_ROW_CLASS;
  protected readonly headingClass = LIST_HEADING_CLASS;
  protected readonly runs = computed(() => runsByGroup(this.items()));
  /** Each routed item's page, by its `route`. The router is read only by a menu that has one. */
  protected readonly pages = computed((): ReadonlyMap<string, UrlTree> => {
    const routes = this.items().flatMap((item) => item.route ?? []);
    if (routes.length === 0) return new Map();
    const router = this.injector.get(Router);
    return new Map(routes.map((route) => [route, router.parseUrl(route)]));
  });
  /**
   * A submenu wears the surface's look without the panel's own display and width: a closed popover stays hidden, as the browser
   * draws it, and an open one is as wide as its rows rather than the screen.
   */
  protected readonly submenuClass = computed(() =>
    [
      ...this.panelClass()
        .split(/\s+/)
        .filter((name) => name !== '' && !PANEL_ONLY.has(name)),
      'fixed inset-auto m-0 w-max',
    ].join(' '),
  );
  protected readonly itemId = (item: NasMenuItem) => testIdOf(this.testId(), `option-${testIdKey(item.id)}`);
  protected readonly subId = (item: NasMenuItem) => testIdOf(this.testId(), `panel-${testIdKey(item.id)}`);
  protected readonly roleOf = (item: NasMenuItem) => (item.mark ? (`menuitem${item.mark}` as const) : 'menuitem');
  protected readonly glyphOf = (item: NasMenuItem) => (typeof item.icon === 'string' ? item.icon : null);
  protected readonly iconOf = (item: NasMenuItem) => (typeof item.icon === 'string' ? null : (item.icon ?? null));
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** When a letter was last typed. */
  private typedAt = Number.NEGATIVE_INFINITY;

  /** The keys this level reads before its engine: Escape in a submenu, and a press on a link or a choice. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') this.leave(event);
    else if (event.key === 'Enter' || event.key === ' ') this.press(event);
    else if (event.key.length === 1) this.typedAt = event.timeStamp;
  }

  /** Escape in a submenu closes that submenu alone, and focus goes back to the item that opened it. */
  private leave(event: KeyboardEvent): void {
    const parent = this.parentItem();
    if (!parent) return;
    event.preventDefault();
    event.stopPropagation();
    parent.close();
    parent.element.focus();
  }

  /**
   * Enter or Space on a link follows it, by the click a pointer makes; Space on a checkbox or a radio item leaves the menu open.
   * Everything else is the engine's: Enter runs an item and closes the menu, and with a modifier it is the browser's own, which opens
   * a link in a new tab. A key held down since it opened the menu presses nothing.
   */
  private press(event: KeyboardEvent): void {
    if (event.repeat) {
      event.preventDefault();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === ' ' && event.timeStamp - this.typedAt < TYPEAHEAD_MS) {
      this.typedAt = event.timeStamp;
      return;
    }
    const row = (event.target as Element).closest<HTMLElement>('[data-action]');
    const item = this.items().find((each) => each.id === row?.getAttribute('data-action'));
    if (!row || !item || item.disabled || item.items?.length) return;
    const link = !!(item.route || item.href);
    if (!link && !(item.mark && event.key === ' ')) return;
    event.preventDefault();
    event.stopPropagation();
    if (link) row.click();
    else this.ticked.emit(item);
  }

  /**
   * A key the opening item hears while its submenu is shown belongs to the submenu: a submenu takes focus as it draws, and a key
   * pressed in between must not move the menu above. Focus moves onto the submenu's active row (its first, before the engine has
   * marked one), and the key follows it there. Tab leaves the menu as it always does.
   */
  protected handOff(event: KeyboardEvent, submenu: Menu<string>, item: MenuItem<string>): void {
    if (event.key === 'Tab' || !submenu.visible()) return;
    if (item.element.ownerDocument.activeElement !== item.element) return;
    const rows = rowsOf(submenu.element);
    const row = rows.find((r) => r.getAttribute('data-active') === 'true') ?? rows.find((r) => r.getAttribute('aria-disabled') !== 'true');
    if (!row) return;
    event.preventDefault();
    event.stopPropagation();
    row.focus();
    const { key, code, shiftKey, ctrlKey, altKey, metaKey, repeat } = event;
    row.dispatchEvent(
      new KeyboardEvent('keydown', { key, code, shiftKey, ctrlKey, altKey, metaKey, repeat, bubbles: true, cancelable: true }),
    );
  }

  /** Shows or hides a submenu as the engine says, beside its item, kept on the screen. */
  placeSubmenu(menu: HTMLElement, item: HTMLElement, visible: boolean): void {
    const popover = menu as HTMLElement & { showPopover?: () => void; hidePopover?: () => void };
    if (!visible) {
      try {
        popover.hidePopover?.();
      } catch {
        // Not shown: nothing to hide.
      }
      return;
    }
    try {
      popover.showPopover?.();
    } catch {
      // Already shown, or no top layer here: the fixed box stands.
    }
    const view = this.doc.defaultView;
    const screen = { width: view?.innerWidth ?? 1280, height: view?.innerHeight ?? 800 };
    const at = item.getBoundingClientRect();
    const box = { width: menu.offsetWidth, height: menu.offsetHeight };
    const rtl = (this.host.closest('[dir]')?.getAttribute('dir') ?? this.doc.documentElement.dir) === 'rtl';
    let left = rtl ? at.left - box.width : at.right;
    if (left + box.width > screen.width - EDGE_PX) left = at.left - box.width;
    if (left < EDGE_PX) left = Math.min(at.right, screen.width - EDGE_PX - box.width);
    const top = Math.max(EDGE_PX, Math.min(at.top - 4, screen.height - EDGE_PX - box.height));
    menu.style.left = `${Math.round(Math.max(EDGE_PX, left))}px`;
    menu.style.top = `${Math.round(top)}px`;
  }
}

/** A submenu's place: shown and placed beside its item while the engine says it is visible, hidden otherwise. */
@Directive({ selector: '[nasSubmenuFor]' })
export class NasSubmenu {
  /** The item that opens this submenu. */
  readonly nasSubmenuFor = input.required<MenuItem<string>>();
  private readonly menu = inject(Menu);
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly level = inject(NasMenuItems);

  constructor() {
    afterRenderEffect(() => {
      const visible = this.menu.visible();
      const item = this.nasSubmenuFor();
      untracked(() => {
        this.level.placeSubmenu(this.element, item.element, visible);
        // Opened from its item by the keyboard or a press, the engine makes a row of the submenu active: focus follows it in the
        // render that shows the submenu, or, while the engine has marked no row yet, once it has settled. A key that reaches the item
        // in between is handed on (`NasMenuItems.handOff`).
        if (!visible) return;
        if (!this.focusActive(item)) setTimeout(() => this.focusActive(item));
      });
    });
  }

  /** Moves focus from the item onto the submenu's active row, if the engine has marked one and focus is still on the item. */
  private focusActive(item: MenuItem<string>): boolean {
    const active = rowsOf(this.element).find((row) => row.getAttribute('data-active') === 'true');
    if (!active || item.element.ownerDocument.activeElement !== item.element) return false;
    active.focus();
    return true;
  }
}

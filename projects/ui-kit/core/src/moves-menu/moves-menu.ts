import { DOCUMENT, DestroyRef, inject } from '@angular/core';
import { injectLayer } from '../layers/layers';
import { NAS_UI_KIT } from '../ui-kit/ui-kit';

/** One row of a menu of moves. */
export interface Move {
  readonly id: string;
  readonly label: string;
  /** A move that cannot be made now: the row stays, and a press on it does nothing. */
  readonly disabled?: boolean;
  /** A row that is one of several sizes says whether it is the size now: a radio row, ticked or not. */
  readonly checked?: boolean;
  /** A line after the row. */
  readonly separator?: boolean;
}

/** What a menu of moves is opened with. */
export interface MovesRequest {
  /**
   * What the menu was opened from: a press on it is not a press outside the menu, and inside an open dialog the menu is drawn in the
   * dialog.
   */
  readonly host: HTMLElement;
  /** A point on the page. With none, the menu opens under the host's corner at the line's start. */
  readonly at?: { readonly x: number; readonly y: number };
  readonly label: string | null;
  readonly part: string;
  /** The menu is `{id}-panel` and a row is `{id}-option-{move id}`. */
  readonly testId: string | null;
  readonly moves: readonly Move[];
  /** A row was chosen. The menu stays open until it is closed. */
  readonly pick: (id: string) => void;
  /** The menu closed by itself: on Escape or Tab focus belongs back where it was (`refocus`), on a press outside or a scroll it does not. */
  readonly closed: (refocus: boolean) => void;
}

/** A menu of moves, as the part that opens it holds it. */
export interface MovesMenu {
  /** Whether the menu is open. */
  readonly open: boolean;
  show(request: MovesRequest): void;
  /** Draws the rows again as the moves stand now, the keyboard's place kept. */
  moves(moves: readonly Move[]): void;
  /** Takes the menu away, and answers whether it was open. */
  close(): boolean;
}

/** The menu keeps this far from every edge of the screen. */
const MARGIN_PX = 8;
/** A menu under its host stands this far from it. */
const GAP_PX = 4;

/**
 * A row's look, as a picker's row has it: its layout, its tint where the pointer and the keyboard are, and a row that cannot be
 * used.
 */
const ROW_CLASS =
  'flex w-full items-center gap-2 rounded-field px-2 py-1.5 text-start outline-none hover:bg-primary/10 focus:bg-primary/10 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';
const RULE_CLASS = 'mx-1 my-1 border-t border-base-300';
const MARK_CLASS = 'radio radio-primary radio-xs pointer-events-none';
const LABEL_CLASS = 'min-w-0 flex-1 truncate';

/**
 * The menu a handle opens in place of a drag: the moves a drag would make, as rows to click. A reorder list's handle, a tab, a
 * splitter's divider and a column's resize handle each open one. A tree's row opens one too, for the actions of its node.
 *
 * It is drawn by hand, with no overlay library, so a part that has one loads nothing more: a `menu` of `menuitem` rows (or
 * `menuitemradio`, for a size among several) over the page, in the top layer where the browser has one and inside the open dialog its
 * host sits in. The first row takes focus as it opens. The arrows, Home and End move along the rows; Escape and Tab close it and hand
 * focus back; a press outside or a scroll of the page closes it and leaves focus where it went. Called in an injection context.
 */
export function injectMovesMenu(): MovesMenu {
  const doc = inject(DOCUMENT);
  const kit = inject(NAS_UI_KIT);
  const layer = injectLayer();
  let panel: HTMLElement | null = null;
  let request: MovesRequest | null = null;
  let unscroll: (() => void) | null = null;

  const rows = (): HTMLElement[] => (panel ? [...panel.querySelectorAll<HTMLElement>('[data-move]')] : []);

  const draw = (moves: readonly Move[]): void => {
    if (!panel || !request) return;
    const at = (doc.activeElement as HTMLElement | null)?.closest?.<HTMLElement>('[data-move]')?.dataset['move'] ?? null;
    panel.replaceChildren();
    for (const move of moves) {
      const row = doc.createElement('button');
      row.type = 'button';
      row.className = ROW_CLASS;
      row.tabIndex = -1;
      row.dataset['move'] = move.id;
      row.setAttribute('role', move.checked === undefined ? 'menuitem' : 'menuitemradio');
      if (move.checked !== undefined) row.setAttribute('aria-checked', String(move.checked));
      if (move.disabled) row.setAttribute('aria-disabled', 'true');
      if (request.testId) row.setAttribute(kit.testIdAttribute, `${request.testId}-option-${move.id}`);
      if (move.checked !== undefined) {
        // The row is the radio; its mark only draws the state, so it is inert: never a control inside a control.
        const mark = doc.createElement('input');
        mark.type = 'radio';
        mark.className = MARK_CLASS;
        mark.tabIndex = -1;
        mark.inert = true;
        mark.checked = move.checked;
        mark.setAttribute('aria-hidden', 'true');
        row.append(mark);
      }
      const label = doc.createElement('span');
      label.className = LABEL_CLASS;
      label.textContent = move.label;
      row.append(label);
      panel.append(row);
      if (move.separator) {
        const rule = doc.createElement('div');
        rule.setAttribute('role', 'separator');
        rule.className = RULE_CLASS;
        panel.append(rule);
      }
    }
    if (at !== null)
      rows()
        .find((row) => row.dataset['move'] === at)
        ?.focus({ preventScroll: true });
  };

  /** Puts the menu at the point, or under its host, and keeps it on the screen. */
  const place = (): void => {
    if (!panel || !request) return;
    const view = doc.defaultView;
    const box = panel.getBoundingClientRect();
    const host = request.host.getBoundingClientRect();
    const rtl = view?.getComputedStyle(request.host).direction === 'rtl';
    const wide = view?.innerWidth ?? 0;
    const tall = view?.innerHeight ?? 0;
    let left = request.at ? request.at.x : rtl ? host.right - box.width : host.left;
    let top = request.at ? request.at.y : host.bottom + GAP_PX;
    // No room below: above the point, or above the host.
    if (tall > 0 && top + box.height > tall - MARGIN_PX) top = (request.at ? request.at.y : host.top - GAP_PX) - box.height;
    if (wide > 0) left = Math.min(left, wide - box.width - MARGIN_PX);
    panel.style.left = `${Math.max(MARGIN_PX, Math.round(left))}px`;
    panel.style.top = `${Math.max(MARGIN_PX, Math.round(top))}px`;
  };

  const close = (): boolean => {
    if (!panel) return false;
    const shown = panel;
    panel = null;
    request = null;
    unscroll?.();
    unscroll = null;
    layer.closed();
    try {
      (shown as HTMLElement & { hidePopover?: () => void }).hidePopover?.();
    } catch {
      // Not shown as a popover: there is nothing to hide.
    }
    shown.remove();
    return true;
  };

  /** The menu closes by itself, and its opener hears whether focus belongs back. */
  const end = (refocus: boolean): void => {
    const closed = request?.closed;
    if (close()) closed?.(refocus);
  };

  const onKeydown = (event: KeyboardEvent): void => {
    const all = rows();
    const at = all.indexOf(doc.activeElement as HTMLElement);
    let to: number;
    if (event.key === 'ArrowDown') to = (at + 1) % all.length;
    else if (event.key === 'ArrowUp') to = (at - 1 + all.length) % all.length;
    else if (event.key === 'Home') to = 0;
    else if (event.key === 'End') to = all.length - 1;
    else {
      // Tab leaves the menu: focus goes back first, so the key moves on from where the menu was opened.
      if (event.key === 'Tab') end(true);
      return;
    }
    event.preventDefault();
    all[to]?.focus({ preventScroll: true });
  };

  const onClick = (event: MouseEvent): void => {
    const row = (event.target as Element | null)?.closest?.<HTMLElement>('[data-move]');
    if (!row || row.getAttribute('aria-disabled') === 'true') return;
    request?.pick(row.dataset['move']!);
  };

  inject(DestroyRef).onDestroy(() => void close());

  return {
    get open(): boolean {
      return panel !== null;
    },
    show(next: MovesRequest): void {
      close();
      request = next;
      const menu = doc.createElement('div');
      panel = menu;
      // A side panel beside the page lets presses through to the page, and all in it with them: the menu takes its own.
      menu.className = ['nas-float pointer-events-auto', kit.looks.listPanel, kit.looks.floating].filter(Boolean).join(' ');
      menu.style.cssText = `position:fixed;inset:auto;margin:0;width:max-content;min-width:11rem;max-width:calc(100vw - ${2 * MARGIN_PX}px);z-index:var(--nas-z-menu, 80)`;
      menu.setAttribute('role', 'menu');
      menu.setAttribute('data-part', next.part);
      if (next.label) menu.setAttribute('aria-label', next.label);
      if (next.testId) menu.setAttribute(kit.testIdAttribute, `${next.testId}-panel`);
      menu.addEventListener('keydown', onKeydown);
      menu.addEventListener('click', onClick);
      // Inside the open dialog its host sits in, where all else is out of reach; else at the end of the page.
      (next.host.closest('dialog[open]') ?? doc.body).append(menu);
      // The top layer puts it over everything; where the browser has none it is a fixed box on the kit's stacking scale.
      if ('popover' in menu) {
        menu.setAttribute('popover', 'manual');
        try {
          (menu as HTMLElement & { showPopover?: () => void }).showPopover?.();
        } catch {
          // Shown already, or not a popover here: it stays a fixed box.
        }
      }
      draw(next.moves);
      place();
      layer.opened({
        kind: 'over',
        panel: menu,
        opener: next.host,
        close: (why) => end(why === 'escape'),
      });
      // What scrolls under the menu leaves it where it no longer belongs.
      const onScroll = (event: Event): void => {
        if (panel && !panel.contains(event.target as Node)) end(false);
      };
      doc.addEventListener('scroll', onScroll, { capture: true, passive: true });
      unscroll = () => doc.removeEventListener('scroll', onScroll, { capture: true });
      (rows().find((row) => row.getAttribute('aria-disabled') !== 'true') ?? rows()[0])?.focus({ preventScroll: true });
    },
    moves(moves: readonly Move[]): void {
      draw(moves);
    },
    close,
  };
}

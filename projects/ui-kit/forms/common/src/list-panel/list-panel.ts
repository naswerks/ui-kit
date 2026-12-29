import { DOCUMENT } from '@angular/common';
import { CdkConnectedOverlay, type FlexibleOverlayPopoverLocation } from '@angular/cdk/overlay';
import { Menu } from '@angular/aria/menu';
import { COMBOBOX_POPUP, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox } from '@angular/aria/listbox';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  TemplateRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  injectCoarsePointer,
  NAS_UI_KIT,
  NasTestId,
  testIdOf,
  ɵinjectLayer as injectLayer,
  type ɵLayerEnd as LayerEnd,
} from '@naswerks/ui-kit/core';
import type { NasMenuItem } from './menu-item';
import type { NasRowContext } from '../row/row';
import {
  RETRY_KEY,
  leadRowId,
  optionId,
  panelPositions,
  retryRowId,
  textKey,
  type NasOption,
  type NasPickerKey,
  type NasPickerPlacement,
} from '../option/option';
import { NasMenuItems } from './menu-items';
import { followScroll } from './follow-scroll';
import { NasOptionList, type NasListLead } from './option-list';

/** A point on the page, for a right-click menu. */
export interface NasListPoint {
  readonly x: number;
  readonly y: number;
}

/** The width of the list: at least as wide as the button (`trigger`), exactly as wide (`exact`), or at least a size such as `16rem`. */
export type NasListWidth = 'trigger' | 'exact' | `${number}rem`;

/** Why the list wants to close. */
export type NasListDismiss = 'escape' | 'tab' | 'outside' | 'detach';

/** The same, as a layer ends: what it stood in closed as a press outside does, with no focus to hand back. */
const DISMISS: Readonly<Record<LayerEnd, NasListDismiss>> = { escape: 'escape', press: 'outside', gone: 'outside' };

/**
 * The list used by the select, multi-select, combobox and menu.
 *
 * Its opener keeps the state; the panel says what was picked
 * (`pick`, the engine's own pick event: the keys picked now), what was run (`run` and `ticked`, a menu's item), when to ask again for
 * options that could not be loaded (`retry`) and when it asks to close (`dismiss`).
 *
 * Three engines, one look:
 * - **Inside an `ngComboboxPopup`** (a picker's trigger or text box carries `ngCombobox`): the list is the popup's listbox. Focus
 *   stays on the trigger; the engine relays its keys and points it at the keyboard's place (`aria-activedescendant`).
 * - **At a point, with no trigger** (`[at]="{ x, y }"`): a plain listbox that takes focus as it opens and owns its keys; Escape and
 *   Tab ask to close.
 * - **A menu** (`actions`): the CDK's menu, its first item focused as it opens.
 */
@Component({
  selector: 'nas-list-panel',
  imports: [CdkConnectedOverlay, ComboboxWidget, Listbox, Menu, NasMenuItems, NasOptionList, NasTestId],
  templateUrl: './list-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasListPanel<T = unknown> {
  /** The button the list belongs to, or a point on the page. */
  readonly at = input.required<Element | NasListPoint>();
  // Where a panel opened at a point belongs: the element it was opened from, so inside an open dialog the panel is drawn inside the
  // dialog (everything outside a modal dialog is inert). A panel at a trigger is drawn right after its trigger already.
  /** The element a list at a point belongs to, so it also works inside a dialog. @default null */
  readonly within = input<Element | null>(null);
  /** Whether the list is open. @default false */
  readonly open = input<boolean>(false);
  /** Which side it opens on. @default 'below' */
  readonly placement = input<NasPickerPlacement>('below');
  /** Which edge of the button it lines up with. @default 'start' */
  readonly align = input<'start' | 'end'>('start');
  /** The width of the list. @default 'trigger' */
  readonly width = input<NasListWidth>('trigger');

  /** The ID of the list. */
  readonly listId = input.required<string>();
  /** A name for the list, for screen readers. @default null */
  readonly label = input<string | null>(null);
  /** The `data-part` of the list. @default null */
  readonly part = input<string | null>(null);
  /** The test ID. The list is `{id}-panel` and an option is `{id}-option-{key}`. @default null */
  readonly testId = input<string | null>(null);
  /** The options. @default [] */
  readonly options = input<readonly NasOption<T>[]>([]);
  /** Returns a unique text for a value. @default String(value) */
  readonly key = input<NasPickerKey<T>>(textKey);
  /** The keys of the selected options. @default [] */
  readonly picked = input<readonly string[]>([]);
  /** Lets the user select more than one option. @default false */
  readonly multi = input<boolean>(false);
  /** The mark next to a selected option. @default 'check' */
  readonly mark = input<'check' | 'checkbox' | 'none'>('check');
  /** Skips disabled options when using the arrow keys. @default false */
  readonly skipDisabled = input<boolean>(false);
  /** Shows which option the keyboard is on. @default true */
  readonly highlight = input<boolean>(true);
  /** Starts at the first or last option instead of the selected one. @default null */
  readonly start = input<'first' | 'last' | null>(null);
  /** The message when there are no options. @default null */
  readonly empty = input<string | null>(null);
  /** Gives the message for no options an ID (`{list}-empty`) and hides it from the list, for a control that is described by it. @default false */
  readonly emptyHeard = input<boolean>(false);
  /** How many more options there are. @default 0 */
  readonly more = input<number>(0);
  /** Lets long labels use more than one line. @default false */
  readonly wrap = input<boolean>(false);
  // The opener projects a search box (`[panel-search]`) at the list's top: the box and the list share the panel, which keeps it
  // in the popup while focus is in the box. The box takes focus as it appears, except on a touch screen, where that would raise the
  // keyboard over the list; and the panel never gets narrower while it is open, whichever rows the search leaves.
  /** Makes room for a search input at the top. @default false */
  readonly search = input<boolean>(false);
  /** Shows a loading message at the end of the list. @default null */
  readonly busy = input<string | null>(null);
  /** Shows an error message with a Retry button. @default false */
  readonly failed = input<boolean>(false);
  /** An extra option at the top, such as "Select all". @default null */
  readonly lead = input<NasListLead | null>(null);
  /** The items of a menu. @default null */
  readonly actions = input<readonly NasMenuItem[] | null>(null);
  /** The template for each option. @default null */
  readonly row = input<TemplateRef<NasRowContext<unknown>> | null>(null);

  /** The user picked an option. */
  readonly pick = output<readonly string[]>();
  /** The user clicked Retry. */
  readonly retry = output<void>();
  /** The user picked a menu item. */
  readonly run = output<NasMenuItem>();
  /** The user changed a checkbox or radio item with Space. */
  readonly ticked = output<NasMenuItem>();
  /** The list wants to close. Close it when this fires. */
  readonly dismiss = output<NasListDismiss>();

  private readonly looks = inject(NAS_UI_KIT).looks;
  protected readonly inPopup = inject(COMBOBOX_POPUP, { optional: true }) !== null;
  protected readonly panelClass = computed(() => {
    const look = this.width() === 'exact' ? this.looks.listPanel.replace(/(^|\s)min-w-\S+/, '') : this.looks.listPanel;
    return ['nas-float', look, this.looks.floating].filter(Boolean).join(' ');
  });
  protected readonly panelId = computed(() => testIdOf(this.testId(), 'panel'));
  protected readonly positions = computed(() => panelPositions(this.placement(), this.align()));
  /** Where the overlay is drawn: right after its trigger, inside the open dialog a point's opener sits in, or in the page's layer. */
  protected readonly popoverLocation = computed((): FlexibleOverlayPopoverLocation => {
    const at = this.at();
    if ('nodeType' in at) return 'inline';
    const dialog = this.within()?.closest('dialog[open]');
    return dialog ? { type: 'parent', element: dialog } : 'global';
  });
  /** The overlay's minimum width: the trigger's, measured as the panel opens (never a layout read on every check), or a fixed one. */
  protected readonly minWidth = computed((): number | string => {
    const width = this.width();
    if (width === 'exact') return '';
    if (width !== 'trigger') return width;
    if (!this.open()) return '';
    const measured = (this.at() as Partial<HTMLElement>).offsetWidth;
    return typeof measured === 'number' ? measured : '';
  });
  /**
   * The keys picked now, as the engine holds them: every one with a row here, so each picked row is `aria-selected` as it is drawn.
   * The engine drops a key that has no row, so a pick whose row comes back (a search cleared) is handed to it again. A multi list's
   * disabled pick is locked, ticked and never toggled. A single list's disabled pick (a value the list no longer offers) stays the
   * value until a person picks another; its engine never lets a disabled pick go, so on a press it keeps both (`onValueChange`
   * reads the new one), and on Enter or Space it takes nothing (`onListKeydown` takes it).
   */
  protected readonly value = computed(() => {
    const key = this.key();
    const rows = new Set(this.options().map((option) => key(option.value)));
    const picked = this.picked().filter((k) => rows.has(k));
    const lead = this.lead();
    return lead?.picked ? [...picked, lead.key] : picked;
  });
  /** The widest a panel with a search box has been since it opened, in pixels: its least width, on a screen that still holds it. */
  private readonly widest = signal(0);
  protected readonly leastWidth = computed(() => (this.widest() > 0 ? `min(${this.widest()}px, calc(100vw - 1rem))` : null));
  /** When a letter last went to the engine's typeahead: within its delay, Space is a letter too, never a pick. */
  private typedAt = Number.NEGATIVE_INFINITY;

  private readonly overlay = viewChild(CdkConnectedOverlay);
  private readonly listbox = viewChild(Listbox);
  private readonly searchPanel = viewChild<ElementRef<HTMLElement>>('searchPanel');
  private readonly coarse = injectCoarsePointer();
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  protected readonly layer = injectLayer();
  /** Stops following the page's scrolling: set while the panel is open. */
  private unfollow: (() => void) | null = null;

  constructor() {
    // A panel destroyed while open is told of no detach: it stops following here.
    inject(DestroyRef).onDestroy(() => this.unfollow?.());
    // The keyboard's place stays in view as the arrows move through a long list (the trigger keeps focus, so nothing else scrolls).
    afterRenderEffect(() => {
      const list = this.listbox();
      const id = list?.activeDescendant();
      if (!id || !this.highlight()) return;
      // jsdom has no scrollIntoView of its own.
      untracked(() => this.document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' }));
    });
    // Where the keyboard's place starts, when the opener asks (the combobox's first arrow): after the engine set its own.
    afterRenderEffect(() => {
      const list = this.listbox();
      const start = this.start();
      if (!list || !start) return;
      // Past the end is the last row, whatever rows stand before and after the options.
      untracked(() => (start === 'first' ? list.gotoFirst() : list.gotoIndex(Number.MAX_SAFE_INTEGER)));
    });
    // The opener's search box takes focus as it appears: as the panel opens, or as the options arrive in an open one.
    afterRenderEffect(() => {
      const panel = this.searchPanel()?.nativeElement;
      if (!panel || this.coarse()) return;
      untracked(() => panel.querySelector<HTMLElement>('[panel-search]')?.focus({ preventScroll: true }));
    });
    afterRenderEffect(() => {
      const panel = this.searchPanel()?.nativeElement;
      this.options();
      const width = panel?.getBoundingClientRect().width ?? 0;
      untracked(() => this.widest.update((widest) => (panel ? Math.max(widest, width) : 0)));
    });
  }

  /** A press in the search panel keeps focus where it is, unless it lands on the search box itself. */
  protected onSearchPanelPress(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (!target?.closest('[panel-search]')) event.preventDefault();
  }

  /**
   * The engine hands the trigger's moves to the popup's widget, which is the box around the search and the list: the list inside it
   * must hear them, so a key the engine sent to the box goes on to the list.
   */
  protected onRelayed(event: KeyboardEvent, list: HTMLElement): void {
    if (event.target !== event.currentTarget) return;
    list.dispatchEvent(new KeyboardEvent(event.type, event));
  }

  /** Closes the list right away. */
  closeNow(): void {
    this.overlay()?.overlayRef?.detach();
  }

  /** The ID of the option the keyboard is on, or null. */
  activeId(): string | null {
    return this.listbox()?.activeDescendant() ?? null;
  }

  // What Enter does on the row the keyboard is on, for a search box that keeps the key to itself: the key of an option's row or of the
  // lead row, for the opener to take; on the Retry row it asks again, and answers null.
  /** Does what Enter does on the current option. Returns its key, or null. */
  enter(): string | null {
    if (this.activeId() !== retryRowId(this.listId())) return this.activeKey();
    this.retry.emit();
    return null;
  }

  /** The key of the option the keyboard is on, or null. */
  activeKey(): string | null {
    const id = this.listbox()?.activeDescendant();
    if (!id) return null;
    const lead = this.lead();
    if (lead && id === leadRowId(this.listId())) return lead.key;
    const key = this.key();
    return (
      this.options()
        .map((o) => key(o.value))
        .find((k) => optionId(this.listId(), k) === id) ?? null
    );
  }

  /**
   * The engine's pick event. A multi list's is the keys picked now. A single list's is read for the one row it picked: the engine
   * lets the old pick go first (an empty change) and takes the new one, both at once, or, while the old pick is disabled, keeps it
   * beside the new one. A key not picked before is the pick; an empty change is a pick only on the picked row itself (picked again).
   */
  protected onValueChange(keys: readonly string[]): void {
    if (keys.includes(RETRY_KEY)) {
      // A press, never a pick: the engine lets go of it, so the next one is a press again.
      this.listbox()?.value.set(this.value());
      this.retry.emit();
      return;
    }
    if (this.multi()) {
      this.pick.emit(keys);
      return;
    }
    const picked = this.picked();
    const fresh = keys.filter((k) => !picked.includes(k));
    if (fresh.length > 0) {
      this.pick.emit([fresh[fresh.length - 1]!]);
      return;
    }
    const active = this.activeKey();
    if (keys.length === 0 && active !== null && picked.includes(active)) this.pick.emit([]);
  }

  /**
   * Every key the list hears, after its engine (relayed from the trigger, or its own at a point). A single list holding a disabled
   * pick: the engine never lets that pick go, so it refuses a new one on Enter or Space; the panel takes it, the keyboard's row,
   * when that row can be picked. Space within the typeahead's delay of a letter is a letter, as the engine reads it.
   */
  protected onListKeydown(event: KeyboardEvent): void {
    const now = performance.now();
    const typing = now - this.typedAt < (this.listbox()?.typeaheadDelay() ?? 500);
    if (event.key.length === 1 && (event.key !== ' ' || typing)) {
      this.typedAt = now;
      return;
    }
    if (this.multi() || (event.key !== 'Enter' && event.key !== ' ') || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
      return;
    const key = this.key();
    const picked = this.picked();
    if (!this.options().some((o) => o.disabled && picked.includes(key(o.value)))) return;
    const active = this.activeKey();
    const row = active === null ? undefined : this.options().find((o) => key(o.value) === active);
    if (row && !row.disabled && !picked.includes(active!)) this.pick.emit([active!]);
  }

  protected onAttach(): void {
    const at = this.at();
    const panel = this.overlay()?.overlayRef.overlayElement;
    if (panel)
      this.layer.opened({
        kind: 'over',
        panel,
        opener: 'nodeType' in at ? (at as HTMLElement) : null,
        place: this.within() as HTMLElement | null,
        close: (why) => this.dismiss.emit(DISMISS[why]),
      });
    if (this.actions())
      afterNextRender(() => this.overlay()?.overlayRef?.overlayElement.querySelector<HTMLElement>('[role^="menuitem"]')?.focus(), {
        injector: this.injector,
      });
    else if (!this.inPopup) afterNextRender(() => this.listbox()?.element.focus(), { injector: this.injector });
    this.unfollow?.();
    this.unfollow = followScroll(
      this.document,
      () => this.overlay()?.overlayRef,
      () => ('nodeType' in at ? (at as Element) : null),
      () => this.dismiss.emit('outside'),
    );
  }

  protected onDetach(): void {
    this.unfollow?.();
    this.unfollow = null;
    this.layer.closed();
    if (this.open()) this.dismiss.emit('detach');
  }

  /** At a point, or a menu: the list owns its keys, and Escape or Tab asks to close it. */
  protected onOwnKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      // Escape closes the innermost popup only: a menu or dialog around this one stays open.
      event.stopPropagation();
      this.dismiss.emit('escape');
    } else if (event.key === 'Tab') {
      this.dismiss.emit('tab');
    }
  }

  /** The engine's pick: an item that runs (never one that opens a submenu), found anywhere in the tree by its id. */
  protected onItemSelected(id: string | undefined): void {
    const find = (items: readonly NasMenuItem[]): NasMenuItem | null => {
      for (const item of items) {
        if (item.id === id) return item;
        const inner = item.items ? find(item.items) : null;
        if (inner) return inner;
      }
      return null;
    };
    const action = find(this.actions() ?? []);
    if (action && !action.disabled && !action.items?.length) this.run.emit(action);
  }
}

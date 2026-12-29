import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  forwardRef,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import {
  NAS_FIELD_CONTROL,
  NAS_VALUE_CONTROL,
  NasAriaIds,
  NasGlyph,
  NasIds,
  NasTestId,
  testIdKey,
  testIdOf,
  type NasValueControl,
  ɵinjectMovesMenu as injectMovesMenu,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import { NasControlState } from '@naswerks/ui-kit/forms/common';
import { checkedStates, toggleChecked, type NasCheckedState } from './checks';

/** An item of a tree. */
export interface NasTreeNode {
  readonly key: string;
  readonly label: string;
  readonly children?: readonly NasTreeNode[];
  readonly disabled?: boolean;
  /** Extra text at the end of the row. */
  readonly note?: string | null;
}

/** An action in an item's menu. */
export interface NasTreeAction {
  readonly id: string;
  readonly label: string;
  /** An action that can't be used now. It stays in the menu, and a click on it does nothing. */
  readonly disabled?: boolean;
}

/** The action a user chose, with its item. */
export interface NasTreeActionPicked {
  readonly node: NasTreeNode;
  /** The `id` of the action. */
  readonly action: string;
}

/** One visible row: its node, its depth and place among its siblings, and whether it has children and they show. */
interface Row {
  readonly node: NasTreeNode;
  readonly level: number;
  readonly size: number;
  readonly place: number;
  readonly parent: string | null;
  readonly branch: boolean;
  readonly open: boolean;
}

/** How long the typed letters gather into one search of the labels, in milliseconds. */
const TYPEAHEAD_MS = 500;

/** How long a finger rests on a row, without moving, before its menu of actions opens, in milliseconds. */
const TOUCH_MENU_MS = 500;

/** How far a resting finger may wander and still be resting, in pixels. */
const TOUCH_SLOP_PX = 10;

/** A menu opened from a row's button stands this far under it, in pixels. */
const MENU_GAP_PX = 4;

/**
 * A tree with optional checkboxes and search.
 *
 * The rows are one
 * flat list in the page (each with its level, its place among its siblings and whether it is open), so past `virtualAfter` visible
 * rows only those near the screen are drawn, and the keys still reach every row. Focus stays on the tree, and the row the keyboard is
 * on is its active descendant.
 *
 * **Checkboxes** (`checkable`): ticking a node ticks all it holds; a node with some of what it holds ticked reads partly ticked (its
 * box's `indeterminate`, set in code, and `aria-checked="mixed"`). The value is the ticked keys in covering form: a node whose whole
 * branch is ticked is written as its own key alone, which also covers a node added to that branch later; unticking one node under it
 * writes the keys of everything else in the branch instead.
 *
 * **Search** (`search`, past fifty nodes by default): a box above the tree keeps the nodes whose label holds the words, with the
 * nodes above them, open.
 *
 * **Actions** (`nodeActions`): a node with actions shows a button at the end of its row, and the actions open in a menu: by a click
 * on that button, a right-click on the row, Shift+F10 or the context menu key on the row the keyboard is on, or a finger that rests
 * on the row. The button is the pointer's and no tab stop. A pick is `actionPicked`; then, and on Escape, focus is back on the tree.
 *
 * Keys: Down and Up move; Right opens a closed node, or moves to its first child; Left closes an open node, or moves to its parent
 * (the two the other way round right to left); Home and End go to the first and last rows; a letter goes to the next row it begins;
 * Space ticks; Enter is `activated`. A form control when checkable: it binds through `[formField]`, a reactive `FormControl`,
 * `[(ngModel)]` or `[(value)]`; each tick is `committed`, and a value the program set fires nothing.
 */
@Component({
  selector: 'nas-tree',
  imports: [NasAriaIds, NasGlyph, NasTestId],
  templateUrl: './tree.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col gap-2',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasTree) },
    { provide: NasControlState, useExisting: forwardRef(() => NasTree) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasTree) },
  ],
})
export class NasTree extends NasControlState implements FormValueControl<readonly string[]>, NasValueControl {
  /** The top-level items. @default [] */
  readonly nodes = input<readonly NasTreeNode[]>([]);
  /** The keys of the checked items. A fully checked branch is only its parent's key. Two-way. */
  readonly value = model<readonly string[]>([]);
  /** The keys of the open items. Two-way. */
  readonly expanded = model<readonly string[]>([]);
  /** Shows checkboxes. @default false */
  readonly checkable = input(false, { transform: booleanAttribute });
  /** Shows a search input. With `auto`, it shows for more than fifty items. @default 'auto' */
  readonly search = input<'auto' | boolean>('auto');
  /** How many items to show before only the visible ones are drawn. @default 200 */
  readonly virtualAfter = input<number>(200);
  /** The height of an item in a long tree (more items than `virtualAfter`), in pixels. @default 32 */
  readonly rowHeight = input<number>(32);
  /** The most height the tree takes before it scrolls. @default '24rem' */
  readonly height = input<string>('24rem');
  /** A name for the tree, for screen readers. @default null */
  readonly label = input<string | null>(null);
  /** Returns the actions of an item, for its menu. An item with no actions has no menu. @default null */
  readonly nodeActions = input<((node: NasTreeNode) => readonly NasTreeAction[]) | null>(null);
  /** The test ID. An item is `{id}-node-{key}`, its actions button `{id}-more-{key}`, the menu `{id}-actions-panel`, the search `{id}-search`. @default null */
  readonly testId = input<string | null>(null);
  /** The user clicked an item or pressed Enter on it. */
  readonly activated = output<NasTreeNode>();
  /** The user chose an action in an item's menu. */
  readonly actionPicked = output<NasTreeActionPicked>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly doc = inject(DOCUMENT);
  private readonly view = this.doc.defaultView;
  private readonly injector = inject(Injector);
  protected readonly words = injectWords('tree', {
    search: 'Search the tree',
    empty: 'Nothing matches',
    actions: (item) => `Actions for ${item}`,
    actionsHint: "Shift+F10 opens an item's actions.",
  });
  /** The menu of a row's actions. */
  private readonly menu = injectMovesMenu();
  /** A finger resting on a row: what ends the wait for it to open the row's menu. */
  private rest: (() => void) | null = null;
  /** A rest opened the menu: the click that follows the finger's lift is no press on the row. */
  private rested = false;
  protected readonly treeId = inject(NasIds).next('nas-tree');
  /** The line that describes a tree whose items have actions. */
  protected readonly actionsHintId = `${this.treeId}-actions-hint`;
  private readonly tree = viewChild.required<ElementRef<HTMLElement>>('tree');
  private readonly scroller = viewChild.required<ElementRef<HTMLElement>>('scroller');

  /** The words typed in the search box. */
  protected readonly query = signal('');
  /** The tree has focus: only then does the keyboard's row show its tint. */
  protected readonly hasFocus = signal(false);
  /** The active row's key: the row the keyboard is on. */
  protected readonly activeKey = signal<string | null>(null);
  protected readonly scrollTop = signal(0);
  protected readonly viewport = signal(384);
  private typed = '';
  private typedAt = 0;

  constructor() {
    super();
    const destroyRef = inject(DestroyRef);
    // The scroll area's height says how many rows a window holds: read as it is drawn, and as it changes.
    afterNextRender(() => {
      this.measure();
      const Observer = this.view?.ResizeObserver;
      if (!Observer) return;
      const observer = new Observer(() => this.measure());
      observer.observe(this.scroller().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
    destroyRef.onDestroy(() => this.endRest());
  }

  private readonly count = computed(() => {
    let n = 0;
    const walk = (list: readonly NasTreeNode[]): void => {
      for (const node of list) {
        n += 1;
        walk(node.children ?? []);
      }
    };
    walk(this.nodes());
    return n;
  });
  protected readonly searching = computed(() => {
    const search = this.search();
    return search === 'auto' ? this.count() > 50 : search;
  });
  /** With words in the search box: the keys of the matches and of every node above one, which show open. */
  private readonly matched = computed((): ReadonlySet<string> | null => {
    const words = this.query().trim().toLowerCase();
    if (!this.searching() || !words) return null;
    const keep = new Set<string>();
    const walk = (list: readonly NasTreeNode[], above: readonly string[]): void => {
      for (const node of list) {
        if (node.label.toLowerCase().includes(words)) for (const key of [...above, node.key]) keep.add(key);
        walk(node.children ?? [], [...above, node.key]);
      }
    };
    walk(this.nodes(), []);
    return keep;
  });
  /** The rows that show: the open branches, or the search's matches with the nodes above them. */
  protected readonly rows = computed((): readonly Row[] => {
    const open = new Set(this.expanded());
    const matched = this.matched();
    const rows: Row[] = [];
    const walk = (list: readonly NasTreeNode[], level: number, parent: string | null): void => {
      const shown = matched ? list.filter((node) => matched.has(node.key)) : list;
      shown.forEach((node, i) => {
        const branch = (node.children?.length ?? 0) > 0;
        const isOpen = branch && (matched ? true : open.has(node.key));
        rows.push({ node, level, size: shown.length, place: i + 1, parent, branch, open: isOpen });
        if (isOpen) walk(node.children ?? [], level + 1, node.key);
      });
    };
    walk(this.nodes(), 1, null);
    return rows;
  });
  protected readonly virtual = computed(() => this.rows().length > this.virtualAfter());
  /** The rows drawn: all of them, or the window near the screen. */
  protected readonly window = computed(() => {
    const rows = this.rows();
    if (!this.virtual()) return { rows, before: 0, after: 0, from: 0 };
    const height = this.rowHeight();
    const from = Math.max(0, Math.floor(this.scrollTop() / height) - 10);
    const to = Math.min(rows.length, Math.ceil((this.scrollTop() + this.viewport()) / height) + 10);
    return { rows: rows.slice(from, to), before: from * height, after: (rows.length - to) * height, from };
  });
  /** The row the keyboard is on: the one set, else the first. */
  protected readonly keyboardRow = computed(() => {
    const rows = this.rows();
    const key = this.activeKey();
    return rows.find((row) => row.node.key === key)?.node.key ?? rows[0]?.node.key ?? null;
  });
  protected readonly activeId = computed(() => {
    const key = this.keyboardRow();
    return key === null ? null : this.rowId(key);
  });
  /** Each node's check, by key. */
  protected readonly checks = computed(() => checkedStates(this.nodes(), this.value() ?? []));
  protected readonly searchId = computed(() => testIdOf(this.testId(), 'search'));
  /** The keys of the drawn rows whose node has actions: each shows the button that opens its menu. A tree that is off shows none. */
  protected readonly withActions = computed((): ReadonlySet<string> => {
    const actions = this.nodeActions();
    const keys = new Set<string>();
    if (actions && !this.disabled()) for (const row of this.window().rows) if (actions(row.node).length > 0) keys.add(row.node.key);
    return keys;
  });

  protected rowId(key: string): string {
    return `${this.treeId}-node-${testIdKey(key)}`;
  }

  protected rowTestId(key: string): string | null {
    return testIdOf(this.testId(), `node-${testIdKey(key)}`);
  }

  protected moreTestId(key: string): string | null {
    return testIdOf(this.testId(), `more-${testIdKey(key)}`);
  }

  protected checkOf(key: string): NasCheckedState {
    return this.checks().get(key) ?? 'unchecked';
  }

  /** The element that a field's label points to. */
  override focusTarget(): HTMLElement | null {
    return this.tree().nativeElement;
  }

  /** The ticked nodes' labels, as a record prints them. */
  protected override displayText(): string {
    const byKey = new Map<string, string>();
    const walk = (list: readonly NasTreeNode[]): void => {
      for (const node of list) {
        byKey.set(node.key, node.label);
        walk(node.children ?? []);
      }
    };
    walk(this.nodes());
    return (this.value() ?? []).map((key) => byKey.get(key) ?? key).join(', ');
  }

  /** Moves focus to the tree. */
  focus(options?: FocusOptions): void {
    this.tree().nativeElement.focus(options);
  }

  protected onScroll(): void {
    this.scrollTop.set(this.scroller().nativeElement.scrollTop);
    this.measure();
  }

  private measure(): void {
    const height = this.scroller().nativeElement.clientHeight;
    if (height > 0) this.viewport.set(height);
  }

  protected onSearchInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  /** Opens or closes a node. */
  protected toggleOpen(row: Row): void {
    if (!row.branch || this.matched()) return;
    const open = this.expanded();
    this.expanded.set(row.open ? open.filter((key) => key !== row.node.key) : [...open, row.node.key]);
  }

  /** Ticks or unticks a node, as a person's press does. */
  protected toggleCheck(row: Row): void {
    if (!this.checkable() || !this.changeable() || row.node.disabled) return;
    this.value.set(toggleChecked(this.nodes(), this.value() ?? [], row.node.key));
    this.noteChange(true);
  }

  /** A press inside a row keeps focus on the tree, which is the one tab stop. */
  protected onPointerDown(event: MouseEvent): void {
    if ((event.target as Element | null)?.closest('[data-part="tree-node"]')) event.preventDefault();
  }

  /**
   * A press on a row: its open mark opens or closes it, its box ticks it, its actions button opens its menu, its label is
   * `activated`; each makes it the keyboard's row, and focus goes to the tree, or into the menu.
   */
  protected onPress(event: MouseEvent): void {
    if (this.rested) {
      this.rested = false;
      return;
    }
    const target = event.target as Element | null;
    const key = target?.closest('[data-part="tree-node"]')?.getAttribute('data-key');
    const row = key === null || key === undefined ? undefined : this.rows().find((r) => r.node.key === key);
    if (!row) return;
    this.activeKey.set(row.node.key);
    const more = target?.closest<HTMLElement>('[data-part="tree-actions"]');
    // A press on the row whose menu is open puts the menu away: on its button that is all it does.
    const shut = this.menu.close();
    if (more) {
      if (shut) this.tree().nativeElement.focus({ preventScroll: true });
      else {
        const box = more.getBoundingClientRect();
        this.showActions(row.node, this.rowElement(row.node.key), { x: box.left, y: box.bottom + MENU_GAP_PX });
      }
      return;
    }
    if (target?.closest('[data-part="tree-check"]')) {
      event.preventDefault();
      this.toggleCheck(row);
    } else if (target?.closest('[data-part="tree-toggle"]')) this.toggleOpen(row);
    else this.activated.emit(row.node);
    this.tree().nativeElement.focus();
  }

  /** Moves the keyboard to a row, and scrolls it into view once it is drawn. */
  private goTo(index: number): void {
    const rows = this.rows();
    const row = rows[Math.max(0, Math.min(rows.length - 1, index))];
    if (!row) return;
    this.activeKey.set(row.node.key);
    const scroller = this.scroller().nativeElement;
    const top = index * this.rowHeight();
    if (this.virtual()) {
      if (top < scroller.scrollTop) scroller.scrollTop = top;
      else if (top + this.rowHeight() > scroller.scrollTop + scroller.clientHeight)
        scroller.scrollTop = top + this.rowHeight() - scroller.clientHeight;
      this.onScroll();
    }
    afterNextRender(() => this.host.querySelector(`#${selectorOf(this.rowId(row.node.key))}`)?.scrollIntoView?.({ block: 'nearest' }), {
      injector: this.injector,
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    const rows = this.rows();
    if (rows.length === 0) return;
    const at = Math.max(
      0,
      rows.findIndex((row) => row.node.key === this.keyboardRow()),
    );
    const row = rows[at]!;
    // Shift+F10 opens the menu of the row the keyboard is on, where the platform sends no context-menu event for it.
    if (event.key === 'F10' && event.shiftKey) {
      if (this.menu.open || this.showActions(row.node, this.rowElement(row.node.key))) event.preventDefault();
      return;
    }
    const rtl = this.view?.getComputedStyle(this.host).direction === 'rtl';
    const inward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const outward = rtl ? 'ArrowRight' : 'ArrowLeft';
    let handled = true;
    if (event.key === 'ArrowDown') this.goTo(at + 1);
    else if (event.key === 'ArrowUp') this.goTo(at - 1);
    else if (event.key === 'Home') this.goTo(0);
    else if (event.key === 'End') this.goTo(rows.length - 1);
    else if (event.key === inward) {
      if (row.branch && !row.open) this.toggleOpen(row);
      else if (row.branch) this.goTo(at + 1);
    } else if (event.key === outward) {
      if (row.branch && row.open && !this.matched()) this.toggleOpen(row);
      else if (row.parent !== null) this.goTo(rows.findIndex((r) => r.node.key === row.parent));
    } else if (event.key === ' ' && this.typed !== '' && Date.now() - this.typedAt < TYPEAHEAD_MS) this.typeahead(' ', at);
    else if (event.key === ' ') this.toggleCheck(row);
    else if (event.key === 'Enter') this.activated.emit(row.node);
    else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) this.typeahead(event.key, at);
    else handled = false;
    if (handled) event.preventDefault();
  }

  /** The letters typed within a moment of each other go to the next row whose label begins with them. */
  private typeahead(letter: string, at: number): void {
    const now = Date.now();
    this.typed = now - this.typedAt < TYPEAHEAD_MS ? this.typed + letter.toLowerCase() : letter.toLowerCase();
    this.typedAt = now;
    const rows = this.rows();
    const start = this.typed.length > 1 ? at : at + 1;
    for (let i = 0; i < rows.length; i += 1) {
      const index = (start + i) % rows.length;
      if (rows[index]!.node.label.toLowerCase().startsWith(this.typed)) {
        this.goTo(index);
        return;
      }
    }
  }

  /** A row's element, or the tree's where the row is outside the drawn window. */
  private rowElement(key: string): HTMLElement {
    return this.host.querySelector<HTMLElement>(`#${selectorOf(this.rowId(key))}`) ?? this.tree().nativeElement;
  }

  /**
   * A right-click on a row opens its menu at the pointer. The context menu key opens the menu of the row the keyboard is on, at
   * that row. A row with no actions leaves the browser's own menu.
   */
  protected onContextMenu(event: MouseEvent): void {
    if (event.defaultPrevented) return;
    const element = (event.target as Element | null)?.closest?.<HTMLElement>('[data-part="tree-node"]') ?? null;
    // The key's event is the tree's own, since focus is on the tree and never on a row.
    const key = element ? element.getAttribute('data-key') : event.button === 2 ? null : this.keyboardRow();
    const node = key === null ? undefined : this.rows().find((row) => row.node.key === key)?.node;
    if (!node) return;
    if (this.menu.open) {
      event.preventDefault();
      return;
    }
    const shown = element
      ? this.showActions(node, element, { x: event.clientX, y: event.clientY })
      : this.showActions(node, this.rowElement(node.key));
    if (shown) event.preventDefault();
  }

  /**
   * A finger that goes down on a row and rests there opens the row's menu, as a right-click does. One that moves first is a scroll,
   * and one that lifts first is a tap.
   */
  protected onRowPointerDown(event: PointerEvent): void {
    this.endRest();
    this.rested = false;
    const element = (event.target as Element | null)?.closest?.<HTMLElement>('[data-part="tree-node"]') ?? null;
    const key = element?.getAttribute('data-key') ?? null;
    if (event.pointerType !== 'touch' || !element || key === null || !this.withActions().has(key)) return;
    const at = { x: event.clientX, y: event.clientY };
    const tree = this.tree().nativeElement;
    const timer = setTimeout(() => {
      this.endRest();
      const node = this.rows().find((row) => row.node.key === key)?.node;
      if (node && !this.menu.open && this.showActions(node, this.rowElement(key), at)) this.rested = true;
    }, TOUCH_MENU_MS);
    const moved = (move: PointerEvent): void => {
      if (Math.hypot(move.clientX - at.x, move.clientY - at.y) > TOUCH_SLOP_PX) this.endRest();
    };
    const lifted = (): void => this.endRest();
    // Heard only while a finger rests: the pointer's every move over the tree would else draw it again.
    tree.addEventListener('pointermove', moved);
    tree.addEventListener('pointerup', lifted);
    tree.addEventListener('pointercancel', lifted);
    this.rest = () => {
      clearTimeout(timer);
      tree.removeEventListener('pointermove', moved);
      tree.removeEventListener('pointerup', lifted);
      tree.removeEventListener('pointercancel', lifted);
    };
  }

  private endRest(): void {
    this.rest?.();
    this.rest = null;
  }

  /**
   * Opens a node's menu of actions, at a point or under what it was opened from, and answers whether the node has any. The node
   * becomes the keyboard's row. A pick is `actionPicked`; then, and on Escape, focus is back on the tree.
   */
  private showActions(node: NasTreeNode, from: HTMLElement, at?: { readonly x: number; readonly y: number }): boolean {
    const actions = this.disabled() ? [] : (this.nodeActions()?.(node) ?? []);
    if (actions.length === 0) return false;
    this.activeKey.set(node.key);
    const back = (): void => this.tree().nativeElement.focus({ preventScroll: true });
    this.menu.show({
      host: from,
      at,
      moves: actions.map(({ id, label, disabled }) => ({ id, label, disabled })),
      label: this.words.actions(node.label),
      part: 'tree-actions-menu',
      testId: testIdOf(this.testId(), 'actions'),
      pick: (id) => {
        this.menu.close();
        back();
        this.actionPicked.emit({ node, action: id });
      },
      closed: (refocus) => {
        const active = this.doc.activeElement;
        // On Escape, and where a press or a scroll left focus on nothing, focus is back on the tree. A press on another control
        // keeps it there: outside the tree, the tree has been left.
        if (refocus || !active || active.matches('body, dialog')) back();
        else if (!this.host.contains(active)) this.noteLeft();
      },
    });
    return true;
  }

  /** Focus that goes into the tree's own menu has not left the tree. */
  protected onFocusOut(event: FocusEvent): void {
    if (NasControlState.leaves(this.host, event) && !this.menu.open) this.noteLeft();
  }

  /** Whether the value can't be changed right now. */
  get valueDisabled(): boolean {
    return !this.changeable() || !this.checkable();
  }

  /** The labels of the items that can be checked. */
  get choiceWords(): readonly string[] {
    const words: string[] = [];
    const walk = (list: readonly NasTreeNode[]): void => {
      for (const node of list) {
        if (!node.disabled) words.push(node.label);
        walk(node.children ?? []);
      }
    };
    walk(this.nodes());
    return words;
  }

  /** Checks or unchecks an item by its key or label. */
  writeValueText(text: string): boolean {
    if (this.valueDisabled) return false;
    const find = (list: readonly NasTreeNode[]): NasTreeNode | null => {
      for (const node of list) {
        if (node.key === text || node.label === text) return node;
        const inner = find(node.children ?? []);
        if (inner) return inner;
      }
      return null;
    };
    const node = find(this.nodes());
    if (!node || node.disabled) return false;
    this.value.set(toggleChecked(this.nodes(), this.value() ?? [], node.key));
    this.noteChange(true);
    this.noteTouched();
    return true;
  }
}

/** An id as a selector: the characters a key may hold escaped. */
function selectorOf(id: string): string {
  return id.replace(/[^\w-]/g, (c) => `\\${c}`);
}

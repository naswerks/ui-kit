import { CdkDrag, CdkDragHandle, CdkDropList, type CdkDragDrop } from '@angular/cdk/drag-drop';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  Directive,
  ElementRef,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  forwardRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import {
  NAS_FIELD_CONTROL,
  NAS_VALUE_CONTROL,
  NasGlyph,
  NasIds,
  NasTestId,
  testIdOf,
  type NasValueControl,
  ɵinjectMovesMenu as injectMovesMenu,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import { NasControlState } from '@naswerks/ui-kit/forms/common';
import { NasGrow } from '@naswerks/ui-kit/grow';
import { htmlToList } from './list-html';

/** What the template can use: the item's text and position. */
export interface NasBulletSlotContext {
  readonly $implicit: string;
  readonly index: number;
}

/** Your own content next to the current item. */
@Directive({ selector: 'ng-template[nasBulletSlot]' })
export class NasBulletSlot {
  /** The template for the current item. */
  readonly template = inject<TemplateRef<NasBulletSlotContext>>(TemplateRef);
}

/** One item as the list draws it: its text and a key that stays with it as it moves. */
interface Row {
  readonly key: number;
  readonly text: string;
}

/**
 * Lets users write a list, with one text box per item.
 *
 * Enter
 * splits the item at the caret into a new one below; Backspace in an empty item removes it and goes to the end of the one before;
 * Arrow Up at an item's start and Arrow Down at its end go to the item before or after. An item moves by its handle (a drag, or a
 * click that opens a menu of moves) or by Alt with Arrow Up or Down, its new place said aloud. A paste of HTML with list items becomes those items' text, and any other
 * paste of several lines becomes an item a line, the first into the caret's place. An empty list shows one empty box, and the value
 * of one empty box is no items. The slot `nasBulletSlot` draws beside the item a person is in.
 *
 * Two limits: `maxLength` is the most items, which is what a form's own length rule on a list means and what a signal form hands the
 * control by that name; at it the Add button is disabled and Enter adds none, and a paste of more is kept whole for the form to
 * refuse. `itemMaxLength` is the most characters in one item: typing stops there, and a paste is cut to fit each item it fills, as
 * a browser cuts a paste into a box with `maxlength`. A value the program set is never cut.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`. Typing is `typing`; an item
 * added, removed, moved or pasted, and the texts as the person leaves the list, are `committed`; a value the program set fires
 * neither. Store HTML of list items with `listToHtml` and read it back with `htmlToList`.
 */
@Component({
  selector: 'nas-bullet-list',
  imports: [CdkDrag, CdkDragHandle, CdkDropList, NasGlyph, NasGrow, NasTestId, NgTemplateOutlet],
  templateUrl: './bullet-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasBulletList) },
    { provide: NasControlState, useExisting: forwardRef(() => NasBulletList) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasBulletList) },
  ],
})
export class NasBulletList extends NasControlState implements FormValueControl<readonly string[]>, NasValueControl {
  /** The items. Two-way. */
  readonly value = model<readonly string[]>([]);
  /** A name for the list, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** Shows a bullet before each item. @default false */
  readonly bullets = input(false, { transform: booleanAttribute });
  /** Shows a handle before each item, to drag or to click for a menu of moves. Without one, Alt with the arrow keys still moves an item. @default true */
  readonly handles = input(true, { transform: booleanAttribute });
  /** The most rows a text box grows to before it scrolls. @default 4 */
  readonly rows = input<number>(4);
  /** The most items allowed. A signal form's `maxLength` rule on the list sets it. @default undefined */
  readonly maxLength = input<number | undefined>(undefined);
  /** The most characters allowed in one item. @default undefined */
  readonly itemMaxLength = input<number | undefined>(undefined);
  /** The test ID. Each item is `{id}-item-{n}`, the Add button is `{id}-add`, and the menu of moves is `{id}-moves-panel`. @default null */
  readonly testId = input<string | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly changes = inject(ChangeDetectorRef);
  protected readonly words = injectWords('bulletList', {
    item: (place, count) => `Item ${place} of ${count}`,
    add: 'Add an item',
    moved: (place, count) => `Moved to ${place} of ${count}`,
    handle: (place) => `Move item ${place}`,
  });
  private readonly moveWords = injectWords('reorder', {
    moveUp: 'Move up',
    moveDown: 'Move down',
    moveToTop: 'Move to top',
    moveToBottom: 'Move to bottom',
  });
  /** The menu a click on a handle opens. */
  private readonly moves = injectMovesMenu();
  /** A drag began on the handle that is down: the click that ends it opens no menu. */
  private dragged = false;
  protected readonly listId = inject(NasIds).next('nas-bullet-list');
  protected readonly slot = contentChild(NasBulletSlot);
  private readonly list = viewChild.required<ElementRef<HTMLElement>>('list');
  private nextKey = 0;
  /** The items as drawn, each with its key. */
  protected readonly items = signal<readonly Row[]>([this.row('')]);
  /** The list holds the most items the form takes. */
  protected readonly full = computed(() => this.items().length >= (this.maxLength() ?? Infinity));
  /** The item a person is in, or null. */
  protected readonly current = signal<number | null>(null);
  /** What the list last said aloud: an item's new place. */
  protected readonly said = signal('');
  protected readonly addId = computed(() => testIdOf(this.testId(), 'add'));
  /**
   * What a person changed since they entered: the texts before their first change, and the texts of their last one. Leaving
   * commits a change of theirs that still stands; texts the program set in between are not theirs, and are where their next change
   * starts from.
   */
  private edit: { readonly before: readonly string[]; readonly last: readonly string[] } | null = null;

  constructor() {
    super();
    // A value the program set redraws the items; a person's own change is drawn already.
    effect(() => {
      const value = this.value() ?? [];
      untracked(() => {
        if (!same(this.texts(), value)) this.items.set((value.length > 0 ? value : ['']).map((text) => this.row(text)));
      });
    });
  }

  private row(text: string): Row {
    this.nextKey += 1;
    return { key: this.nextKey, text };
  }

  /** The texts the items hold, as the value: one empty box is no items. */
  private texts(): readonly string[] {
    const texts = this.items().map((row) => row.text);
    return texts.length === 1 && texts[0] === '' ? [] : texts;
  }

  /** An item's test id: its place now, from 1, whichever item stands there. */
  protected itemId(index: number): string | null {
    return testIdOf(this.testId(), `item-${index + 1}`);
  }

  /** An item's id on the page: its own while it lives, wherever it moves, so what points at it still does. */
  protected boxId(row: Row): string {
    return `${this.listId}-item-${row.key}`;
  }

  /** The first item's text box. */
  override focusTarget(): HTMLElement | null {
    return this.box(0);
  }

  /** The element that a field's label names. */
  labelTarget(): HTMLElement | null {
    return this.list().nativeElement;
  }

  /** The items as a record prints them: one a line. */
  protected override displayText(): string {
    return this.texts().join('\n');
  }

  /** Moves focus to the first item. */
  focus(options?: FocusOptions): void {
    this.box(0)?.focus(options);
  }

  private box(index: number): HTMLTextAreaElement | null {
    const row = this.items()[index];
    return row ? this.host.querySelector<HTMLTextAreaElement>(`#${this.boxId(row)}`) : null;
  }

  /**
   * Moves focus into an item's box, the caret at `caret` (its end when null). The list is drawn first, in the same turn as the key
   * that changed it, so the next key a person types lands in the new box, never the old one.
   */
  private focusItem(index: number, caret: number | null): void {
    this.changes.detectChanges();
    const box = this.box(index);
    if (!box) return;
    box.focus();
    const at = caret ?? box.value.length;
    box.setSelectionRange?.(at, at);
  }

  /** Writes the items as a person's change: `typing` while typing, `committed` for an item added, removed, moved or pasted. */
  private change(rows: readonly Row[], final: boolean): void {
    this.items.set(rows);
    const texts = this.texts();
    const now = this.value() ?? [];
    if (same(texts, now)) return;
    this.edit = { before: this.edit !== null && same(this.edit.last, now) ? this.edit.before : now, last: texts };
    this.value.set(texts);
    this.noteChange(final);
  }

  protected onText(index: number, event: Event): void {
    if (!this.changeable()) return;
    const text = (event.target as HTMLTextAreaElement).value;
    this.change(
      this.items().map((row, i) => (i === index ? { ...row, text } : row)),
      false,
    );
  }

  protected onKeydown(index: number, event: KeyboardEvent): void {
    const box = event.target as HTMLTextAreaElement;
    const start = box.selectionStart ?? 0;
    const end = box.selectionEnd ?? start;
    const rows = this.items();
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      if (!this.changeable() || this.full()) return;
      const text = rows[index]!.text;
      const next = [...rows];
      next.splice(index, 1, { ...rows[index]!, text: text.slice(0, start) }, this.row(text.slice(end)));
      this.change(next, true);
      this.focusItem(index + 1, 0);
    } else if (event.key === 'Backspace' && start === 0 && end === 0 && rows[index]!.text === '' && rows.length > 1) {
      event.preventDefault();
      if (!this.changeable()) return;
      this.change(
        rows.filter((_, i) => i !== index),
        true,
      );
      this.focusItem(Math.max(0, index - 1), null);
    } else if (event.altKey && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const to = index + (event.key === 'ArrowUp' ? -1 : 1);
      if (!this.changeable() || to < 0 || to >= rows.length) return;
      this.move(index, to);
      this.focusItem(to, start);
    } else if (event.key === 'ArrowUp' && start === 0 && end === 0 && index > 0) {
      event.preventDefault();
      this.focusItem(index - 1, null);
    } else if (event.key === 'ArrowDown' && start === box.value.length && end === start && index < rows.length - 1) {
      event.preventDefault();
      this.focusItem(index + 1, 0);
    }
  }

  /**
   * A paste of several items: HTML's list items, or the text's lines; the first goes into the caret's place, the rest after it. A
   * paste of one line is the text box's own, which a browser cuts at `maxlength`.
   */
  protected onPaste(index: number, event: ClipboardEvent): void {
    const data = event.clipboardData;
    if (!data || !this.changeable()) return;
    const html = data.getData('text/html');
    const lines = html && /<li[\s>]/i.test(html) ? htmlToList(html) : data.getData('text/plain').split(/\r\n|\n|\r/);
    if (lines.length < 2 && !(html && /<li[\s>]/i.test(html))) return;
    event.preventDefault();
    if (lines.length === 0) return;
    const box = event.target as HTMLTextAreaElement;
    const start = box.selectionStart ?? 0;
    const end = box.selectionEnd ?? start;
    const rows = this.items();
    const text = rows[index]!.text;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const most = this.itemMaxLength();
    // Each pasted line is cut to the room its item has beside the text already there, which is kept.
    const fitted = lines.map((line, i) => {
      const held = (i === 0 ? before.length : 0) + (i === lines.length - 1 ? after.length : 0);
      return most === undefined ? line : line.slice(0, Math.max(0, most - held));
    });
    const pasted = fitted.map((line, i) => {
      const first = i === 0 ? before : '';
      const last = i === fitted.length - 1 ? after : '';
      return i === 0 ? { ...rows[index]!, text: first + line + last } : this.row(first + line + last);
    });
    const next = [...rows];
    next.splice(index, 1, ...pasted);
    this.change(next, true);
    this.focusItem(index + fitted.length - 1, fitted[fitted.length - 1]!.length + (fitted.length === 1 ? before.length : 0));
  }

  protected onHandleDown(): void {
    this.dragged = false;
  }

  protected onDragStarted(): void {
    this.dragged = true;
    this.moves.close();
  }

  /** A click on a handle, with no drag: a menu of the moves the item can make. The moved item's box takes focus. */
  protected onHandleClick(index: number, event: MouseEvent): void {
    if (this.dragged || !this.changeable()) {
      this.dragged = false;
      return;
    }
    const handle = event.currentTarget as HTMLElement;
    const last = this.items().length - 1;
    const to: Readonly<Record<string, number>> = { up: index - 1, down: index + 1, top: 0, bottom: last };
    this.moves.show({
      host: handle,
      moves: [
        { id: 'up', label: this.moveWords.moveUp, disabled: index === 0 },
        { id: 'down', label: this.moveWords.moveDown, disabled: index === last, separator: true },
        { id: 'top', label: this.moveWords.moveToTop, disabled: index === 0 },
        { id: 'bottom', label: this.moveWords.moveToBottom, disabled: index === last },
      ],
      label: this.words.handle(index + 1),
      part: 'bullet-moves',
      testId: testIdOf(this.testId(), 'moves'),
      pick: (id) => {
        this.moves.close();
        const place = to[id];
        if (place === undefined || place === index || !this.changeable()) return;
        this.move(index, place);
        this.focusItem(place, null);
      },
      closed: (refocus) => {
        if (refocus) handle.focus({ preventScroll: true });
      },
    });
  }

  /** A drag let go over the list: the item goes where it was dropped. */
  protected onDropped(event: CdkDragDrop<readonly Row[]>): void {
    if (event.previousIndex === event.currentIndex || !this.changeable()) return;
    this.move(event.previousIndex, event.currentIndex);
  }

  private move(from: number, to: number): void {
    const next = [...this.items()];
    const [row] = next.splice(from, 1);
    next.splice(to, 0, row!);
    this.change(next, true);
    this.said.set(this.words.moved(to + 1, next.length));
  }

  /** Adds an empty item at the end and goes into it. */
  protected add(): void {
    if (!this.changeable()) return;
    const rows = this.items();
    if (rows.length === 1 && rows[0]!.text === '') {
      this.focusItem(0, null);
      return;
    }
    this.change([...rows, this.row('')], true);
    this.focusItem(rows.length, 0);
  }

  protected onItemFocus(index: number): void {
    this.current.set(index);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!NasControlState.leaves(this.host, event)) return;
    this.current.set(null);
    const now = this.value() ?? [];
    const changed = this.edit !== null && same(this.edit.last, now) && !same(this.edit.before, now);
    this.edit = null;
    if (changed) this.committed.emit();
    this.noteLeft();
  }

  /** Whether the value can't be changed right now. */
  get valueDisabled(): boolean {
    return !this.changeable();
  }

  /** Always empty, because there are no options. */
  readonly choiceWords: readonly string[] = [];

  /** Sets the items from a text, one per line. */
  writeValueText(text: string): boolean {
    if (!this.changeable()) return false;
    const lines = text === '' ? [] : text.split(/\r\n|\n|\r/);
    this.change(
      (lines.length > 0 ? lines : ['']).map((line) => this.row(line)),
      true,
    );
    this.edit = null;
    this.noteTouched();
    return true;
  }
}

function same(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((text, i) => text === b[i]);
}

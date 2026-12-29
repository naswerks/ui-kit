import { Combobox, ComboboxPopup } from '@angular/aria/combobox';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  contentChild,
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
  NAS_UI_KIT,
  NAS_VALUE_CONTROL,
  NasAriaIds,
  NasGlyph,
  NasIds,
  NasTestId,
  testIdOf,
  type NasValueControl,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import {
  ɵemptyLineId as emptyLineId,
  ɵfailedLineId as failedLineId,
  NasControlState,
  NasListPanel,
  NasPickerInputs,
  NasRow,
  type NasOption,
  type NasPickerSize,
} from '@naswerks/ui-kit/forms/common';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/** The field trigger's classes, by size: whole literals, so the stylesheet build sees every one. */
const FIELD: Record<NasPickerSize, string> = {
  md: 'input w-full cursor-pointer justify-between text-start',
  sm: 'input input-sm w-full cursor-pointer justify-between text-start',
  xs: 'input input-xs w-full cursor-pointer justify-between text-start',
};

/**
 * Lets users pick one option from a list.
 *
 * In a form the trigger is a field; in a toolbar or a header it is a pill. Both
 * open the same list: group headings, notes at the end of a row, badges, the picked row checked, a row that cannot be picked
 * saying why. A row template (`<ng-template nasRow let-option>`) draws a row's inside.
 *
 * Its engine is `@angular/aria`'s combobox and listbox: the trigger keeps focus while its list is open, pointing at the keyboard's
 * place (`aria-activedescendant`). Keyboard: Arrow Down or Up, Enter or Space on the trigger opens it on the picked row; the arrows
 * move (past a row that cannot be picked), a letter jumps by label, Enter or Space picks and closes, Escape or Tab closes. `value`
 * is two-way, found by its key (`key`); picking the option already picked closes with no change.
 *
 * **Options from a server.** `suggest` asks the host for the options to a text, as the list opens and a moment after the last
 * keystroke in its search box, and shows the answers as given; `pickedOptions` gives a picked value its words before any answer holds
 * it. A host that loads the whole list sets `loading` until it is here, or `failed` when it could not be loaded, and hears `retry`.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`, takes the form's state
 * as inputs, and reports only a person's pick (`committed`), never a value the program set.
 */
@Component({
  selector: 'nas-select',
  imports: [NasAriaIds, NasTooltip, Combobox, ComboboxPopup, NasGlyph, NasListPanel, NasTestId],
  templateUrl: './select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'min-w-0 max-w-full',
    '[class.flex]': "variant() === 'field'",
    '[class.inline-flex]': "variant() === 'pill'",
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
    '[attr.hidden]': 'hidden() || null',
  },
  providers: [
    // Whatever acts on a control by its element sets the pick through here, as a person picking does.
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasSelect) },
    { provide: NasControlState, useExisting: forwardRef(() => NasSelect) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasSelect) },
  ],
})
export class NasSelect<T = string> extends NasPickerInputs<T> implements FormValueControl<T | null>, NasValueControl {
  /** The options. @default [] */
  readonly options = input<readonly NasOption<T>[]>([]);
  /** The selected value, or null. Two-way. */
  readonly value = model<T | null>(null);
  /** The text when nothing is selected. @default null */
  readonly placeholder = input<string | null>(null);
  /** A label, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** Shows a search input. With `auto`, it shows for more than ten options, or with `suggest`. @default 'auto' */
  readonly search = input<'auto' | boolean>('auto');
  /** Shows a clear button. @default false */
  readonly clearable = input(false, { transform: booleanAttribute });
  /** Lets long labels use more than one line in the list. @default false */
  readonly wrap = input(false, { transform: booleanAttribute });
  /** The label of a selected value that isn't in `options` yet. @default [] */
  readonly pickedOptions = input<readonly NasOption<T>[]>([]);
  /** The text for a selected value that is no longer an option. @default null */
  readonly staleLabel = input<string | null>(null);
  /** The list opened. */
  readonly opened = output<void>();
  /** The list closed. */
  readonly closed = output<void>();

  private readonly isShown = signal(false);
  /** Whether the list is open. */
  readonly open = this.isShown.asReadonly();

  private readonly kit = inject(NAS_UI_KIT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly listId = inject(NasIds).next('nas-select');
  protected readonly words = injectWords('select', {
    placeholder: 'Choose',
    empty: 'No options',
    search: 'Search',
    clear: 'Clear',
    stale: 'No longer available',
    fix: 'Fix',
  });
  protected readonly rowTemplate = contentChild(NasRow);
  protected readonly shownPlaceholder = computed(() => this.placeholder() ?? this.words.placeholder);
  /** The words typed in the list's search box. */
  protected readonly query = signal('');
  /** Whether the list shows its search box. */
  protected readonly searching = computed(() => {
    const search = this.search();
    return search === 'auto' ? this.suggest() !== null || this.options().length > 10 : search;
  });
  /** The options the list shows: the host's answers, or its own options, those whose label holds the words typed. */
  protected readonly shownOptions = computed(() => {
    const words = this.query().trim().toLowerCase();
    if (this.suggest() || !this.searching() || !words) return this.offered();
    return this.options().filter((option) => option.label.toLowerCase().includes(words));
  });
  /** The value's key, or null when nothing is picked: an empty value, or an empty text. */
  private readonly heldKey = computed(() => {
    const value = this.value();
    return value === null || value === undefined ? null : this.key()(value) || null;
  });
  /** The value is known to be no longer one of the options: shown with its mark and a Fix. */
  protected readonly stale = computed(() => {
    const held = this.heldKey();
    return held !== null && this.complete() && !this.offeredByKey().has(held);
  });
  /** What the trigger says is picked, or null when nothing is: the option's label, else the value's key. */
  protected readonly pickedWords = computed(() => (this.stale() ? this.staleLabel() : null) ?? this.current()?.label ?? this.heldKey());
  protected readonly canClear = computed(
    () => this.clearable() && this.changeable() && this.value() !== null && this.value() !== undefined,
  );
  protected readonly fixId = computed(() => testIdOf(this.testId(), 'fix'));
  protected readonly clearId = computed(() => testIdOf(this.testId(), 'clear'));
  protected readonly searchId = computed(() => testIdOf(this.testId(), 'search'));
  /** The row the keyboard is on, which the search box points at while focus is in it. */
  protected readonly activeRow = computed(() => (this.open() ? (this.panel()?.activeId() ?? null) : null));
  /** The picked option: found by key; an empty value (null) is the option whose value is empty too, if there is one. */
  protected readonly current = computed(() => {
    const value = this.value();
    if (value === null || value === undefined) return this.offered().find((o) => o.value === value) ?? null;
    return this.optionOf(this.key()(value), this.pickedOptions());
  });
  protected readonly picked = computed(() => {
    const current = this.current();
    const held = current ? this.key()(current.value) : this.heldKey();
    return held === null ? [] : [held];
  });
  /**
   * While the open list says its options could not be loaded, or that it has none to choose, the element with focus is described by
   * that line. The line for none is no child of the listbox, which holds options alone, so the description is how it is heard.
   */
  protected readonly describedBy = computed(() => {
    if (!this.open()) return null;
    if (this.loadFailed()) return failedLineId(this.listId);
    return this.shownOptions().length === 0 && !this.waiting() ? emptyLineId(this.listId) : null;
  });
  protected readonly triggerClass = computed(() =>
    this.variant() === 'pill' ? `${this.kit.looks.pillTrigger[this.size()]} max-w-full font-normal` : FIELD[this.size()],
  );
  /** The trigger's accessible name: what is picked and what it is ("Plan: Standard"), never the name alone. */
  protected readonly ariaName = computed(() => {
    const label = this.label();
    const picked = this.pickedWords();
    const shown = this.stale() ? `${picked} (${this.words.stale})` : (picked ?? this.shownPlaceholder());
    return label ? `${label}: ${shown}` : null;
  });

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild(NasListPanel);

  protected override isOpen(): boolean {
    return this.isShown();
  }

  /** The element that a field's label points to. */
  override focusTarget(): HTMLElement | null {
    return this.trigger().nativeElement;
  }

  /** What is picked, a value no longer offered too. */
  protected override displayText(): string {
    return this.pickedWords() ?? '';
  }

  /** The words in the list's search box. */
  protected override searchText(): string {
    return this.query();
  }

  /** Moves focus to the button. */
  focus(options?: FocusOptions): void {
    this.trigger().nativeElement.focus(options);
  }

  /** The engine opened or closed the list (a key, a press, Escape, focus leaving). */
  protected onExpanded(expanded: boolean): void {
    if (!expanded) {
      this.close(false);
      return;
    }
    // Safari gives a pressed button no focus, and the open list is worked from the trigger.
    this.trigger().nativeElement.focus();
    this.show();
  }

  /** Opens the list. */
  show(): void {
    if (!this.changeable() || this.isShown()) return;
    this.query.set('');
    this.isShown.set(true);
    this.suggestions.askNow();
    this.opened.emit();
  }

  /**
   * Closes the list; `refocus` hands focus back to the trigger. The panel comes off the page now, not at the next change
   * detection: it sits right after the trigger, so a Tab that runs before it is gone could land in it.
   */
  protected close(refocus: boolean): void {
    if (!this.isShown()) return;
    this.isShown.set(false);
    this.suggestions.stop();
    this.panel()?.closeNow();
    if (refocus) this.trigger().nativeElement.focus();
    this.closed.emit();
  }

  /**
   * After the engine heard the key: it opens on Arrow Down, Enter and Space; Arrow Up opens it too. Tab closes it at once and moves on.
   * What the key did is drawn before the next one comes.
   */
  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowUp' && !this.isShown() && this.changeable()) {
      event.preventDefault();
      this.show();
    } else if (event.key === 'Tab') {
      this.close(false);
    }
    if (this.isShown()) this.settle();
  }

  /**
   * The search box hands the list's moves to the trigger, whose engine moves through the list: the arrows, Home, End and the
   * pages; Enter picks the row the keyboard is on. Escape and Tab close the list from the box, focus back on the trigger. A key an
   * input method composes with is the box's own.
   */
  protected onSearchKeydown(event: KeyboardEvent): void {
    if (NasPickerInputs.composing(event)) return;
    if (event.key === 'Enter' || NasPickerInputs.moves(event)) {
      event.preventDefault();
      this.settle();
      // The answer for the text is on its way, and the rows are an earlier text's: the key has none to act on.
      if (this.suggestions.behind) return;
      if (event.key !== 'Enter') {
        this.trigger().nativeElement.dispatchEvent(new KeyboardEvent('keydown', { key: event.key, bubbles: true, cancelable: true }));
        return;
      }
      const key = this.panel()?.enter() ?? null;
      if (key !== null) this.onPick([key]);
      this.settle();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close(true);
      // The trigger's engine hears of it, so the next Enter opens the list again.
      this.settle();
    } else if (event.key === 'Tab') {
      this.close(true);
    }
  }

  protected onSearchInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.query.set(text);
    if (this.suggest()) this.suggestions.askSoon(text);
  }

  /** Fix: opens the list, which never holds the stale value, for a value that is an option. */
  protected fix(): void {
    this.trigger().nativeElement.focus();
    this.show();
  }

  /** Clears the value as a person's change, focus back on the trigger. */
  protected clearValue(): void {
    if (!this.changeable()) return;
    this.value.set(null);
    this.noteChange(true);
    this.noteTouched();
    this.trigger().nativeElement.focus();
  }

  protected onFocusOut(event: FocusEvent): void {
    if (NasControlState.leaves(this.host, event)) this.noteLeft();
  }

  /**
   * A pick, the one path: the engine's own pick event (Enter, Space or a press on a row) and the value door (`writeValueText`)
   * both come here. The keys picked now; an empty list is the picked row picked again, which keeps the value. Either way the list
   * closes and focus is the trigger's.
   */
  protected onPick(keys: readonly string[]): void {
    const option = keys.length > 0 ? this.offeredByKey().get(keys[0]!) : null;
    if (option && !option.disabled && this.changeable()) {
      const changed = this.key()(option.value) !== this.picked()[0];
      this.value.set(option.value);
      if (changed) this.noteChange(true);
    }
    this.close(true);
  }

  /** Whether the value can't be changed right now. */
  get valueDisabled(): boolean {
    return !this.changeable();
  }

  /** The labels of the options that can be picked. */
  get choiceWords(): readonly string[] {
    return this.offered()
      .filter((o) => !o.disabled)
      .map((o) => o.label);
  }

  /** Picks an option by its value or label. */
  writeValueText(text: string): boolean {
    const key = this.key();
    const option = this.offeredByKey().get(text) ?? this.offered().find((o) => o.label === text);
    if (!option || option.disabled || !this.changeable()) return false;
    this.onPick([key(option.value)]);
    this.noteTouched();
    return true;
  }
}

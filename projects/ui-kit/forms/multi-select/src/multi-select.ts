import { Combobox, ComboboxPopup } from '@angular/aria/combobox';
import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Renderer2,
  afterNextRender,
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
  testIdKey,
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
  type NasListLead,
  type NasOption,
  type NasPickerSize,
  type NasPickerVariant,
} from '@naswerks/ui-kit/forms/common';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/**
 * The trigger's classes, by variant and size: whole literals, so the stylesheet build sees every one. A pill is the kit's pill
 * look (`looks.pillTrigger`) with this layout added: the height its chips wrap in, its width and its weight.
 */
const TRIGGER: Record<NasPickerVariant, Record<NasPickerSize, string>> = {
  field: {
    md: 'input h-auto min-h-10 w-full cursor-pointer justify-between py-1.5 text-start',
    sm: 'input input-sm h-auto min-h-8 w-full cursor-pointer justify-between py-1 text-start',
    xs: 'input input-xs h-auto min-h-6 w-full cursor-pointer justify-between py-0.5 text-start',
  },
  pill: {
    md: 'h-auto min-h-10 max-w-full justify-between py-1.5 font-normal',
    sm: 'h-auto min-h-8 max-w-full justify-between py-1 font-normal',
    xs: 'h-auto min-h-6 max-w-full justify-between py-0.5 font-normal',
  },
};

/** The select-all row's key in the engine's value: one no option's key can be. */
const ALL = '\u0000all';

/**
 * Lets users pick several options from a list.
 *
 * The list opens
 * over everything (the browser's top layer) and stays open while you pick; Escape, Tab or a press outside closes it. Keyboard:
 * Arrow Down or Up, Enter or Space on the trigger opens it; the arrows move (a locked row is reached, never toggled), a letter jumps
 * by label, Enter or Space ticks. Focus stays on the trigger, which points at the keyboard's place (`aria-activedescendant`).
 *
 * The options draw in the order given, so the caller fixes the order once and every row reads the same. A locked choice, held for
 * another reason, is a picked option that is disabled, with its reason: ticked, an outlined chip, its reason on the chip and the
 * row, never toggled, so it stays in `value`. `value` is two-way, in the options' order, each found by its key.
 *
 * A picked value the list does not hold is never dropped by a tick elsewhere: it keeps its chip, before the others, and a ticked row
 * at the top of the list, which a press clears. Once every option is here, it is marked as no longer an option, and a Fix beside the
 * trigger opens the list.
 *
 * **Options from a server.** `suggest` asks the host for the options to a text, as the list opens and a moment after the last
 * keystroke in its search box, and shows the answers as given; `pickedOptions` gives picked values their words before any answer
 * holds them. The picks then keep the order they were made in. A host that loads the whole list sets `loading` until it is here, or
 * `failed` when it could not be loaded, and hears `retry`.
 *
 * Past ten options the list carries a search box at its top (`search`), focused as the list opens: typing narrows the rows, the
 * arrows move through them and Enter ticks the row the keyboard is on. `selectAll` adds a first row that ticks every option the list
 * shows, or clears them, a locked choice staying as it is; it reads partly ticked while some are. Past `summaryAfter` picks the
 * trigger says how many are picked ("4 selected") in place of the chips, its accessible name still naming each.
 *
 * With `removable`, each chip carries a remove control: a press on it takes that pick off as unticking its row does, the list
 * staying as it is, open or shut. A locked choice has none, and neither has a control whose value cannot change.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`; each tick a person makes
 * is `committed`, and a value the program set fires nothing.
 */
@Component({
  selector: 'nas-multi-select',
  imports: [NasAriaIds, NasTooltip, Combobox, ComboboxPopup, NasGlyph, NasListPanel, NasTestId, NgTemplateOutlet],
  templateUrl: './multi-select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'min-w-0',
    '[class.flex]': "variant() === 'field'",
    '[class.inline-flex]': "variant() === 'pill'",
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    // Whatever acts on a control by its element ticks through here, as a person's press does.
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasMultiSelect) },
    { provide: NasControlState, useExisting: forwardRef(() => NasMultiSelect) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasMultiSelect) },
  ],
})
export class NasMultiSelect extends NasPickerInputs<string> implements FormValueControl<readonly string[]>, NasValueControl {
  /** The options. @default [] */
  readonly options = input<readonly NasOption<string>[]>([]);
  /** The selected values. Two-way. */
  readonly value = model<readonly string[]>([]);
  /** The text when nothing is selected. @default null */
  readonly placeholder = input<string | null>(null);
  /** A label, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** Shows a search input. With `auto`, it shows for more than ten options, or with `suggest`. @default 'auto' */
  readonly search = input<'auto' | boolean>('auto');
  /** The labels of selected values that aren't in `options` yet. @default [] */
  readonly pickedOptions = input<readonly NasOption<string>[]>([]);
  /** Shows a "Select all" option. @default false */
  readonly selectAll = input(false, { transform: booleanAttribute });
  /** Shows a count instead of the labels when more options than this are selected. @default null */
  readonly summaryAfter = input<number | null>(null);
  /** Shows a remove button on each selected option, except a locked one. @default false */
  readonly removable = input(false, { transform: booleanAttribute });
  /** The list opened. */
  readonly opened = output<void>();
  /** The list closed. */
  readonly closed = output<void>();

  private readonly isShown = signal(false);
  /** Whether the list is open. */
  readonly open = this.isShown.asReadonly();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly listId = inject(NasIds).next('nas-multi-select');
  private readonly kit = inject(NAS_UI_KIT);
  protected readonly words = injectWords('multiSelect', {
    placeholder: 'None',
    empty: 'No options',
    search: 'Search',
    selectAll: 'Select all',
    selected: (count) => `${count} selected`,
    remove: (label) => `Remove ${label}`,
  });
  /** The words of a pick that is no longer an option are the select's: its note, and its Fix. */
  private readonly selectWords = injectWords('select', { stale: 'No longer available', fix: 'Fix' });
  protected readonly staleWords = this.selectWords.stale;
  protected readonly fixWords = this.selectWords.fix;
  protected readonly rowTemplate = contentChild(NasRow);
  protected readonly triggerClass = computed(() =>
    this.variant() === 'pill' ? `${this.kit.looks.pillTrigger[this.size()]} ${TRIGGER.pill[this.size()]}` : TRIGGER.field[this.size()],
  );
  protected readonly shownPlaceholder = computed(() => this.placeholder() ?? this.words.placeholder);

  /**
   * The picked choices: what the chips show and the list ticks (a locked one among them). First those the options do not hold, then
   * the rest in the options' order; with `suggest`, whose answers change with the text, in the value's own. A value nothing names
   * shows its key. A form may hand the control null (before `ngModel`'s first value, or after a reset), which picks nothing.
   */
  protected readonly chips = computed((): readonly NasOption<string>[] => {
    const key = this.key();
    const picks = new Map<string, NasOption<string>>();
    for (const value of this.value() ?? [])
      picks.set(key(value), this.optionOf(key(value), this.pickedOptions()) ?? { value, label: key(value) });
    if (this.suggest()) return [...picks.values()];
    const offered = this.offeredByKey();
    return [
      ...[...picks].filter(([k]) => !offered.has(k)).map(([, option]) => option),
      ...[...offered].filter(([k]) => picks.has(k)).map(([, option]) => option),
    ];
  });
  protected readonly picked = computed(() => this.chips().map((o) => this.key()(o.value)));
  /** The picks the options do not hold. */
  private readonly outside = computed(() => this.chips().filter((chip) => !this.offeredByKey().has(this.key()(chip.value))));

  /** The words typed in the list's search box. */
  protected readonly query = signal('');
  /** Whether the list shows its search box. */
  protected readonly searching = computed(() => {
    const search = this.search();
    return search === 'auto' ? this.suggest() !== null || this.options().length > 10 : search;
  });
  /**
   * The rows the list shows: the picks the options do not hold, so each can be cleared, then the host's answers or its own options.
   * The words typed narrow all but the answers. While the options load, a pick among them would leave its row for another place.
   */
  protected readonly shownOptions = computed(() => {
    const words = this.searching() ? this.query().trim().toLowerCase() : '';
    const holds = (option: NasOption<string>) => option.label.toLowerCase().includes(words);
    const outside = this.loading() ? [] : this.outside().filter(holds);
    return [
      ...outside.map((option) => (this.isStale(option) ? { ...option, note: this.staleWords } : option)),
      ...(this.suggest() || !words ? this.offered() : this.options().filter(holds)),
    ];
  });
  /**
   * While the open list says its options could not be loaded, or that a search left none to choose, the element with focus is
   * described by that line. The line for none is no child of the listbox, which holds options alone, so the description is how it is
   * heard.
   */
  protected readonly describedBy = computed(() => {
    if (!this.open()) return null;
    if (this.loadFailed()) return failedLineId(this.listId);
    return this.searching() && this.shownOptions().length === 0 && !this.waiting() ? emptyLineId(this.listId) : null;
  });
  /** The shown options a person may tick: what the select-all row stands for. */
  private readonly tickable = computed(() => this.shownOptions().filter((option) => !option.disabled));
  /** The select-all row: ticked when every option it stands for is, partly when some are. */
  protected readonly lead = computed((): NasListLead | null => {
    if (!this.selectAll()) return null;
    const key = this.key();
    const picked = new Set(this.picked());
    const tickable = this.tickable();
    const count = tickable.filter((option) => picked.has(key(option.value))).length;
    return {
      key: ALL,
      label: this.words.selectAll,
      picked: tickable.length > 0 && count === tickable.length,
      partly: count > 0 && count < tickable.length,
    };
  });
  /** The trigger's count in place of its chips, past `summaryAfter` picks. */
  protected readonly summary = computed(() => {
    const after = this.summaryAfter();
    const count = this.chips().length;
    return after !== null && count > after ? this.words.selected(count) : null;
  });
  /** A pick a person can clear is no longer one of the options: the Fix shows. */
  protected readonly fixable = computed(() => this.changeable() && this.chips().some((chip) => !chip.disabled && this.isStale(chip)));
  protected readonly fixId = computed(() => testIdOf(this.testId(), 'fix'));
  protected readonly searchId = computed(() => testIdOf(this.testId(), 'search'));
  /** The row the keyboard is on, which the search box points at while focus is in it. */
  protected readonly activeRow = computed(() => (this.open() ? (this.panel()?.activeId() ?? null) : null));

  /** The trigger's accessible name: what is picked and what it is ("Roles: Admin, Reader"), never the name alone. */
  protected readonly ariaName = computed(() => {
    const label = this.label();
    const picked = this.chips()
      .map((chip) => (this.isStale(chip) ? `${chip.label} (${this.staleWords})` : chip.label))
      .join(', ');
    return label ? `${label}: ${picked || this.shownPlaceholder()}` : null;
  });

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild(NasListPanel);

  constructor() {
    super();
    const renderer = inject(Renderer2);
    const destroyRef = inject(DestroyRef);
    // A chip's remove control is inside the trigger, a button, which may hold nothing that takes focus. So the trigger hears the
    // press itself, on its way down to the control and before its engine would: the engine never hears it.
    afterNextRender(() => {
      const heard = (event: MouseEvent) => this.onRemovePress(event);
      destroyRef.onDestroy(renderer.listen(this.trigger().nativeElement, 'click', heard, { capture: true }));
    });
  }

  protected override isOpen(): boolean {
    return this.isShown();
  }

  /** The element that a field's label points to. */
  override focusTarget(): HTMLElement | null {
    return this.trigger().nativeElement;
  }

  /** The picks' labels, in order. */
  protected override displayText(): string {
    return this.chips()
      .map((option) => option.label)
      .join(', ');
  }

  /** The words in the list's search box. */
  protected override searchText(): string {
    return this.query();
  }

  /** Whether a pick is known to be no longer one of the options. */
  protected isStale(pick: NasOption<string>): boolean {
    return this.complete() && !this.offeredByKey().has(this.key()(pick.value));
  }

  /** Whether a pick's chip carries a remove control: never a locked choice, and none while the value cannot change. */
  protected removes(pick: NasOption<string>): boolean {
    return this.removable() && this.changeable() && !pick.disabled;
  }

  protected keyOf(pick: NasOption<string>): string {
    return this.key()(pick.value);
  }

  protected removeId(pick: NasOption<string>): string | null {
    return testIdOf(this.testId(), `remove-${testIdKey(this.keyOf(pick))}`);
  }

  /**
   * A press that lands on a chip's remove control takes that pick off, as unticking its row does. The press goes no further: the
   * trigger's engine hears none, so the list neither opens nor closes. Focus goes to the trigger first, which a browser that gives
   * a pressed button none would leave elsewhere, so the control has been entered before its value changes.
   */
  private onRemovePress(event: MouseEvent): void {
    const control = (event.target as Element | null)?.closest?.('[data-part="multi-select-remove"]');
    if (!control) return;
    event.preventDefault();
    event.stopPropagation();
    const key = control.getAttribute('data-key');
    const pick = this.chips().find((chip) => this.keyOf(chip) === key);
    if (!pick || !this.removes(pick)) return;
    this.trigger().nativeElement.focus();
    this.apply(this.picked().filter((k) => k !== key));
  }

  /** Fix: opens the list, whose first rows are the picks that are no longer options, for a person to clear. */
  protected fix(): void {
    this.trigger().nativeElement.focus();
    this.show();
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

  /** Closes the list now (a Tab must not land in a list on its way out); `refocus` hands focus back to the trigger. */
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
   * The search box hands the list's moves to the trigger, whose engine moves through the list: the arrows, Home, End and the pages;
   * Enter ticks the row the keyboard is on, the list staying open. Escape closes the list from the box, focus back on the trigger;
   * Tab closes it and moves on. A key an input method composes with is the box's own.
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
      if (key !== null) this.toggle(key);
      this.settle();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close(true);
      // The trigger's engine hears of it, so the next Enter opens the list again.
      this.settle();
    } else if (event.key === 'Tab') {
      this.close(false);
    }
  }

  protected onSearchInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.query.set(text);
    if (this.suggest()) this.suggestions.askSoon(text);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (NasControlState.leaves(this.host, event)) this.noteLeft();
  }

  /**
   * A tick, the one path: the engine's own pick event (Enter, Space or a press on a row: the keys ticked now) and the value door
   * (`writeValueText`) both come here. The engine never toggles a disabled row, so a locked choice stays picked. The picks keep
   * their order (`chips`), so the chips never reshuffle; the list stays open.
   */
  protected onPick(keys: readonly string[]): void {
    if (!this.changeable()) return;
    const lead = this.lead();
    const all = keys.includes(ALL);
    if (lead && all !== lead.picked) {
      this.tickAll(all);
      return;
    }
    // The engine knows only the rows it draws: a pick the search hides, or a locked one, is kept as it stands.
    const key = this.key();
    const shown = new Set(this.shownOptions().map((option) => key(option.value)));
    const locked = new Set(
      this.chips()
        .filter((option) => option.disabled)
        .map((option) => key(option.value)),
    );
    const kept = this.picked().filter((k) => !shown.has(k) || locked.has(k));
    this.apply([...kept, ...keys.filter((k) => shown.has(k) && !locked.has(k))]);
  }

  /** Writes the picks the keys name, in the order the chips keep, as a person's change; the same picks again change nothing. */
  private apply(keys: readonly string[]): void {
    const key = this.key();
    const wanted = new Set(keys);
    const order = this.suggest() ? [...this.chips(), ...this.offered()] : [...this.outside(), ...this.options()];
    const next = new Map(order.map((option) => [key(option.value), option.value] as const).filter(([k]) => wanted.has(k)));
    const before = this.picked();
    if (next.size === before.length && [...next.keys()].every((k, i) => k === before[i])) return;
    this.value.set([...next.values()]);
    this.noteChange(true);
  }

  /** Ticks every option the list shows, or clears them: the select-all row. A locked choice is no tickable option, so it stays. */
  private tickAll(on: boolean): void {
    const key = this.key();
    const picked = new Set(this.picked());
    for (const option of this.tickable()) {
      if (on) picked.add(key(option.value));
      else picked.delete(key(option.value));
    }
    this.apply([...picked]);
  }

  /** Ticks or clears one row, as Enter on it does: the select-all row ticks or clears every option it stands for. */
  private toggle(flipped: string): void {
    if (flipped === ALL) {
      this.tickAll(!this.lead()?.picked);
      return;
    }
    const picked = this.picked();
    this.apply(picked.includes(flipped) ? picked.filter((k) => k !== flipped) : [...picked, flipped]);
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

  /** Selects or clears an option by its value or label. */
  writeValueText(text: string): boolean {
    const key = this.key();
    const options = [...this.outside(), ...this.offered()];
    const option = options.find((o) => key(o.value) === text) ?? options.find((o) => o.label === text);
    if (!option || option.disabled || !this.changeable()) return false;
    this.toggle(key(option.value));
    this.noteTouched();
    return true;
  }
}

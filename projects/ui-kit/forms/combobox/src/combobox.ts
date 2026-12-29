import { Combobox, ComboboxPopup } from '@angular/aria/combobox';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  contentChild,
  effect,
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
  NasIds,
  NasTestId,
  type NasValueControl,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';
import {
  ɵcutLineId as cutLineId,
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

/** The text box's classes, by variant and size: whole literals, so the stylesheet build sees every one. */
const FIELD: Record<NasPickerVariant, Record<NasPickerSize, string>> = {
  field: {
    md: 'input w-full',
    sm: 'input input-sm w-full',
    xs: 'input input-xs w-full',
  },
  pill: {
    md: 'input input-primary w-full',
    sm: 'input input-primary input-sm w-full',
    xs: 'input input-primary input-xs w-full',
  },
};

/** The typed row's key in the engine's value: one no option's key can be. */
const TYPED = '\u0000typed';

/**
 * A text input with suggestions. Users can pick one or type their own text.
 *
 * The text is the value (an option only fills it in), so a
 * text no option names is still a value. A list cut at `limit` says how many it left out, in a last line that is no option, and
 * the text box is described by that line while the list is cut, so it is heard.
 *
 * Its engine is `@angular/aria`'s combobox: focus stays in the text box, the list follows by `aria-activedescendant`. Keyboard:
 * typing or Arrow Down opens the list; the arrows move through it; Enter takes the highlighted option; Escape closes the list.
 * Nothing is highlighted until you move, so Enter never swaps your text for an option you did not choose (and a form's own Enter
 * goes on).
 *
 * **Suggestions from the host while typing** (an autocomplete): `suggest` is asked for the text a moment after the last keystroke
 * (`behavior.suggestDelayMs`), the earlier ask aborted through its signal, and an answer for text no longer in the box dropped; the
 * list shows the answers as given. While an ask is out the box is busy and the list's last line says so (never an option). When one
 * fails the list says that too, over a Retry row the arrows reach, and the text box is described by the line. `query` tells the host
 * each text asked for, for a host that loads the options itself and sets `loading`. `typed` adds a row, "Use …", while the text names
 * no option: taking it keeps the text as typed. `noMatchText` is a line the list shows, once the typing has paused, while the text
 * matches no suggestion: it is no option, and the text box is described by it.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`. Typing is `typing`; a
 * pick, or the text as a person leaves the box, is `committed`; a value the program set fires neither, and asks for nothing.
 */
@Component({
  selector: 'nas-combobox',
  imports: [NasTooltip, Combobox, ComboboxPopup, NasAriaIds, NasListPanel, NasTestId],
  templateUrl: './combobox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'min-w-0',
    '[class.flex]': "variant() === 'field'",
    '[class.inline-flex]': "variant() === 'pill'",
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'onFocusIn()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    // Whatever acts on a control by its element writes the text through here, as a person's pick or typing does.
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasCombobox) },
    { provide: NasControlState, useExisting: forwardRef(() => NasCombobox) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasCombobox) },
  ],
})
export class NasCombobox extends NasPickerInputs<string> implements FormValueControl<string>, NasValueControl {
  /** The suggestions. @default [] */
  readonly options = input<readonly NasOption<string>[]>([]);
  /** The text. Two-way. */
  readonly value = model<string>('');
  /** The placeholder. @default '' */
  readonly placeholder = input<string>('');
  /** Uses a monospace font. @default false */
  readonly mono = input(false, { transform: booleanAttribute });
  /** A label, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** The most suggestions to show at once. @default 60 */
  readonly limit = input<number>(60);
  /** `contains` shows the suggestions that contain the text. `given` shows them all, if you filter them yourself. @default 'contains' */
  readonly match = input<'contains' | 'given'>('contains');
  /** The shortest text allowed. @default undefined */
  readonly minLength = input<number | undefined>(undefined);
  /** The longest text allowed. @default undefined */
  readonly maxLength = input<number | undefined>(undefined);
  /** The patterns the text has to match. @default [] */
  readonly pattern = input<readonly RegExp[]>([]);
  /** Shows an option to use the text as typed. @default false */
  readonly typed = input(false, { transform: booleanAttribute });
  /** A message the list shows when no suggestion matches the text. @default null */
  readonly noMatchText = input<string | null>(null);
  /** The text the user typed, after they stop typing. */
  readonly query = output<string>();
  /** The user picked a suggestion. */
  readonly picked = output<NasOption<string>>();
  /** The list opened. */
  readonly opened = output<void>();
  /** The list closed. */
  readonly closed = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kit = inject(NAS_UI_KIT);
  protected readonly words = injectWords('combobox', { loading: 'Loading suggestions', useTyped: (text) => `Use “${text}”` });
  protected readonly listId = inject(NasIds).next('nas-combobox');
  protected readonly rowTemplate = contentChild(NasRow);
  protected readonly fieldClass = computed(() => FIELD[this.variant()][this.size()]);
  /** A person wants the list: they typed, pressed the box or Arrow Down, and have not closed it or left. It shows once it has something to show. */
  private readonly shown = signal(false);
  /** The engine's open state is being written to follow what the list has to show: that write is no person's closing. */
  private following = false;
  /** Whether the list is open. */
  readonly open = computed(() => this.showList());
  /** The arrows moved into the list since the text last changed: only now does the keyboard's place show, and Enter take it. */
  protected readonly moved = signal(false);
  /** Where the keyboard's place starts as the arrows first move: the first row (Arrow Down) or the last (Arrow Up). */
  protected readonly start = signal<'first' | 'last' | null>(null);
  /** The text in the box: a form may hand the control null (before `ngModel`'s first value, or after a reset), which is no text. */
  protected readonly text = computed(() => this.value() ?? '');
  /**
   * What a person typed since their last final choice: the text before their first change, and the text of their last one. Leaving
   * commits a change of theirs that still stands; a value the program set in between is not theirs.
   */
  private edit: { readonly before: string; readonly last: string } | null = null;

  /** The options that contain the typed text, in the caller's order; every one, when the caller matched them (`match`). */
  private readonly matches = computed(() => {
    if (this.suggest()) return this.offered();
    const typed = this.text().trim().toLowerCase();
    const all = this.options();
    return typed && this.match() === 'contains'
      ? all.filter((s) => s.label.toLowerCase().includes(typed) || s.value.toLowerCase().includes(typed))
      : all;
  });
  /** What the list shows: the matches up to `limit`. */
  protected readonly shownOptions = computed(() => this.matches().slice(0, this.limit()));
  /** How many matches the cut left out. */
  protected readonly more = computed(() => Math.max(0, this.matches().length - this.shownOptions().length));
  /** The option the text names, picked in the list. */
  protected readonly pickedKeys = computed(() => {
    const key = this.key();
    const text = this.text();
    const hit = this.shownOptions().find((o) => o.value === text);
    return hit ? [key(hit.value)] : [];
  });
  /** The list's last line while the options for the text are being loaded. */
  protected readonly busy = computed(() => (this.waiting() ? this.words.loading : null));
  /** The row that takes the text as typed: while there is text and no option shown is it. */
  protected readonly typedRow = computed((): NasListLead | null => {
    const text = this.text();
    if (!this.typed() || !text.trim() || this.shownOptions().some((option) => option.value === text)) return null;
    return { key: TYPED, label: this.words.useTyped(text), picked: false, partly: false, mark: 'none' };
  });
  /**
   * The line for a text no suggestion matches: the host's words, once the typing has paused and the options in hand are the ones for
   * the text. Never while they load or after they could not be loaded, and never for an empty box.
   */
  protected readonly noMatch = computed(() => {
    const words = this.noMatchText();
    if (!words || !this.text().trim() || this.shownOptions().length > 0 || this.waiting() || this.loadFailed()) return null;
    return this.suggestions.settled() ? words : null;
  });
  protected readonly showList = computed(
    () =>
      this.shown() &&
      this.changeable() &&
      (this.shownOptions().length > 0 || this.busy() !== null || this.loadFailed() || this.typedRow() !== null || this.noMatch() !== null),
  );
  /**
   * What the open list's last line says is heard, not only seen: the text box is described by the line that says the suggestions could
   * not be loaded, by the one that says nothing matches, or by the one that says how many more there are.
   */
  protected readonly describedBy = computed(() => {
    if (!this.showList()) return null;
    if (this.loadFailed()) return failedLineId(this.listId);
    if (this.noMatch() !== null) return emptyLineId(this.listId);
    return this.more() > 0 ? cutLineId(this.listId) : null;
  });

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly engine = viewChild(Combobox);
  private readonly panel = viewChild(NasListPanel);

  constructor() {
    super();
    // The engine's open state follows whether the list shows: typing opens it, but with no option to show it stays shut (and says
    // so). The one writer, so the two never part. A list shut for having nothing to show is still wanted: it opens when the
    // suggestions for the text arrive.
    let wasShown = false;
    effect(() => {
      const shown = this.showList();
      const engine = this.engine();
      if (engine && engine.expanded() !== shown) {
        this.following = true;
        engine.expanded.set(shown);
        this.following = false;
      }
      if (shown !== wasShown) {
        wasShown = shown;
        if (shown) this.opened.emit();
        else this.closed.emit();
      }
    });
    // Before the engine hears a key (a listener on the host, in the capture phase): until the arrows move, Enter takes nothing,
    // and the first arrow shows the keyboard's place on the first row (Down) or the last (Up) rather than stepping past it.
    const listener = (event: KeyboardEvent) => this.beforeTheEngine(event);
    afterNextRender(() => this.host.addEventListener('keydown', listener, true));
    inject(DestroyRef).onDestroy(() => this.host.removeEventListener('keydown', listener, true));
  }

  protected override isOpen(): boolean {
    return this.showList();
  }

  /** The element that a field's label points to. */
  override focusTarget(): HTMLElement | null {
    return this.field().nativeElement;
  }

  /** The text in the box. */
  protected override displayText(): string {
    return this.value() ?? '';
  }

  /** The text in the box is what a person searches by. */
  protected override searchText(): string {
    return this.text();
  }

  protected override noteAsked(text: string): void {
    this.query.emit(text);
  }

  /** Moves focus to the text input. */
  focus(options?: FocusOptions): void {
    this.field().nativeElement.focus(options);
  }

  /** The person typed: the text is the value, and the keyboard's place is let go. */
  protected onText(text: string): void {
    if (!this.changeable()) return;
    this.edit = { before: this.edit?.before ?? this.text(), last: text };
    this.value.set(text);
    this.letGo();
    this.noteChange(false);
    this.suggestions.askSoon(text);
  }

  /** The Retry row was pressed: the list starts over, with nothing highlighted until a person moves. */
  protected override askAgain(): void {
    this.letGo();
    super.askAgain();
  }

  /** The engine opened or closed the list (typing, Escape, focus leaving). */
  protected onExpanded(expanded: boolean): void {
    if (this.following) return;
    if (expanded) this.shown.set(true);
    else this.close();
  }

  // Opens the list, as a press on the box or Arrow Down does, while it has something to show. With `suggest` and no answer yet for the
  // text in the box, it asks for it now rather than after the typing's pause, since nothing is being typed.
  /** Opens the list. */
  show(): void {
    if (!this.changeable() || this.showList()) return;
    this.shown.set(true);
    this.suggestions.askNow();
  }

  /**
   * After the engine heard the key: Tab and Escape close the list, also one that is wanted and has nothing to show yet, and what any
   * other of the list's keys did is drawn before the next one comes.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Tab' || event.key === 'Escape') this.close();
    else if (this.showList() && (event.key === 'Enter' || NasPickerInputs.moves(event))) this.settle();
  }

  protected onFocusIn(): void {
    this.noteEntered();
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!NasControlState.leaves(this.host, event)) return;
    this.close();
    const changed = this.editStands();
    this.edit = null;
    if (changed) this.committed.emit();
    this.noteLeft();
  }

  /**
   * A pick, the one path for Enter and a press (the engine's own pick event, on the row the keyboard or the pointer is on) and the
   * value door: the option's value becomes the text, the list closes, and `picked` says which. Focus is the box's only when its
   * list was open (a person's pick from it); a pick through the door leaves focus where it was.
   */
  protected onPick(keys: readonly string[]): void {
    const wanted = keys[0] ?? this.panel()?.activeKey() ?? null;
    if (wanted === TYPED) {
      this.takeTyped();
      return;
    }
    const key = this.key();
    this.take(this.shownOptions().find((o) => key(o.value) === wanted));
  }

  /** Closes the list. The text stays. */
  close(): void {
    this.shown.set(false);
    this.letGo();
    this.panel()?.closeNow();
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

  /** Picks an option by its value or label, or types the text. */
  writeValueText(text: string): boolean {
    if (!this.changeable()) return false;
    const option = this.offeredByKey().get(text) ?? this.offered().find((o) => o.label === text);
    if (option?.disabled) return false;
    if (option) this.take(option);
    else {
      this.onText(text);
      this.committed.emit();
      this.edit = null;
    }
    this.noteTouched();
    return true;
  }

  private take(option: NasOption<string> | undefined): void {
    if (!option || option.disabled || !this.changeable()) return;
    const fromTheList = this.showList();
    const changed = option.value !== this.text();
    this.value.set(option.value);
    this.suggestions.stop();
    this.close();
    if (fromTheList) this.field().nativeElement.focus();
    if (changed) this.noteChange(true);
    // The pick is final: leaving now finds nothing new to commit.
    this.edit = null;
    this.picked.emit(option);
  }

  /** The typed row: the text stays as typed, the list closes, and the choice is final. */
  private takeTyped(): void {
    if (!this.changeable()) return;
    const fromTheList = this.showList();
    this.close();
    if (fromTheList) this.field().nativeElement.focus();
    if (this.editStands()) this.noteChange(true);
    this.edit = null;
  }

  /** Whether the text in the box is a person's own change: what they last typed, and not what the box held before they began. */
  private editStands(): boolean {
    return this.edit !== null && this.edit.last === this.text() && this.edit.before !== this.text();
  }

  private letGo(): void {
    this.moved.set(false);
    this.start.set(null);
  }

  private beforeTheEngine(event: KeyboardEvent): void {
    if (event.target !== this.field().nativeElement) return;
    if (NasPickerInputs.composing(event)) {
      // An input method's own arrows, Enter and Escape: the text box's, never the list's.
      event.stopPropagation();
      return;
    }
    const arrow = event.key === 'ArrowDown' || event.key === 'ArrowUp';
    if (!this.changeable() || !(arrow || event.key === 'Enter')) return;
    this.settle();
    const shown = this.showList();
    if (shown && this.suggestions.behind) {
      // The answer for the text is on its way, and the rows are an earlier text's: none is moved to, and Enter is the box's own.
      if (arrow) event.preventDefault();
      event.stopPropagation();
    } else if (this.moved()) {
      return;
    } else if (event.key === 'Enter' && shown) {
      // The text is the value: nothing is taken, and the key goes on to the box's own default (a form's submit).
      event.stopPropagation();
    } else if (event.key === 'ArrowDown' || (event.key === 'ArrowUp' && shown)) {
      event.preventDefault();
      event.stopPropagation();
      this.moved.set(true);
      this.start.set(event.key === 'ArrowDown' ? 'first' : 'last');
      this.show();
      this.settle();
    }
  }
}

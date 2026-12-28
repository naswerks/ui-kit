import {
  ApplicationRef,
  Directive,
  ElementRef,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  isDevMode,
  output,
  type Signal,
} from '@angular/core';
import { ɵinjectWords as injectWords, ɵisComposing as isComposing } from '@naswerks/ui-kit/core';
import { NasControlState } from '../control/control-state';
import {
  sharesOneKey,
  textKey,
  type NasOption,
  type NasPickerKey,
  type NasPickerPlacement,
  type NasPickerSize,
  type NasPickerVariant,
} from '../option/option';
import { Suggestions, type NasSuggest } from './suggestions';

/** The keys that move through an open list. */
const LIST_MOVES: readonly string[] = ['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageUp', 'PageDown'];

/** What a developer is told of options that hold objects under the default key. */
const UNKEYED =
  "The options hold objects and the picker has no [key], so every option has the same key and any pick takes the first. Give it [key], a function that answers each value's own text. The picker: %o";

// The inputs the pickers share, declared once: `nas-select`, `nas-multi-select` and `nas-combobox` extend this, and each honors
// every one: its trigger's size and look, the side its list opens on, its trigger's own hover, the key a value is found by, the host
// asked for the options (`suggest`) and the options on their way (`loading`). The menu's sizes sit on the same scale
// (`NasPickerSize`). Each picker is a value control too (`NasControlState`).
/** The inputs that the select, multi-select and combobox share. */
@Directive()
export abstract class NasPickerInputs<T> extends NasControlState {
  /** The size. @default 'md' */
  readonly size = input<NasPickerSize>('md');
  /** `field` for a form, or `pill` for a toolbar. @default 'field' */
  readonly variant = input<NasPickerVariant>('field');
  /** Where the list opens. It moves if there's no room. @default 'below' */
  readonly placement = input<NasPickerPlacement>('below');
  /** A tooltip for the button. @default null */
  readonly triggerTitle = input<string | null>(null);
  // The text a value is found by: a pick is the option whose key is the value's key, so it survives a list fetched again, and
  // each option's id ends in its key. The value as text by default, which tells objects apart by nothing: give objects a key.
  /** Returns a unique text for each value. Set this if your values are objects. @default String(value) */
  readonly key = input<NasPickerKey<T>>(textKey);
  /** Loads the options for a search text, for searching on a server. @default null */
  readonly suggest = input<NasSuggest<T> | null>(null);
  /** Shows a loading message in the list. @default false */
  readonly loading = input(false, { transform: booleanAttribute });
  /** Shows an error message with a Retry button in the list. @default false */
  readonly failed = input(false, { transform: booleanAttribute });
  /** The test ID. The list is `{id}-panel` and an option is `{id}-option-{key}`. @default null */
  readonly testId = input<string | null>(null);

  /** The user clicked Retry. Load the options again. Not needed with `suggest`. */
  readonly retry = output<void>();

  /** The options. */
  abstract readonly options: Signal<readonly NasOption<T>[]>;

  /** The words every list shares. */
  protected readonly listWords = injectWords('list', { loading: 'Loading' });
  /** The asks of `suggest`, and their answers. */
  protected readonly suggestions = new Suggestions<T>({
    suggest: () => this.suggest(),
    key: () => this.key(),
    text: () => this.searchText(),
    open: () => this.isOpen(),
    asked: (text) => this.noteAsked(text),
  });
  /** The options offered now: the host's answers to `suggest`, else `options`. */
  protected readonly offered = computed(() => (this.suggest() ? this.suggestions.answers() : this.options()));
  /** The options offered now, by their keys. */
  protected readonly offeredByKey = computed(() => {
    const key = this.key();
    const options = new Map<string, NasOption<T>>();
    for (const option of this.offered()) if (!options.has(key(option.value))) options.set(key(option.value), option);
    return options;
  });
  /**
   * Every option there is, is here, so a value outside them is known to be no longer an option. Not while they load, not after they
   * could not be loaded, not while there are none yet, and never with `suggest`, whose answers are only the ones for a text.
   */
  protected readonly complete = computed(() => !this.suggest() && !this.loading() && !this.failed() && this.options().length > 0);
  /** The options are on their way. */
  protected readonly waiting = computed(() => this.suggestions.asking() || this.loading());
  /** The options could not be loaded, by `suggest` or by the host. */
  protected readonly loadFailed = computed(() => this.suggestions.failed() || this.failed());
  private readonly app = inject(ApplicationRef);

  constructor() {
    super();
    if (!isDevMode()) return;
    const element: unknown = inject(ElementRef).nativeElement;
    const watch = effect(() => {
      if (!sharesOneKey(this.offered(), this.key())) return;
      // Once per picker is enough.
      watch.destroy();
      console.warn(UNKEYED, element);
    });
  }

  /**
   * The option a value's key names, for its words: one offered now, one of the picks the host names (`named`), or one `suggest` has
   * answered before.
   */
  protected optionOf(wanted: string, named: readonly NasOption<T>[]): NasOption<T> | null {
    const key = this.key();
    return (
      this.offeredByKey().get(wanted) ?? named.find((option) => key(option.value) === wanted) ?? this.suggestions.seen().get(wanted) ?? null
    );
  }

  /** The Retry row was pressed: `suggest` is asked again, or the host is told. */
  protected askAgain(): void {
    if (this.suggest()) this.suggestions.retry();
    else this.retry.emit();
  }

  /** The text a person searches by now. */
  protected abstract searchText(): string;

  /** The host is asked for the options to a text. */
  protected noteAsked(_text: string): void {
    // The combobox tells its host.
  }

  /**
   * Draws now what the last keys did: the rows for the text in the box, and the row an arrow moved to. A key the list takes is handled
   * between two of these, so it acts on the rows for the text as it stands, however soon it follows the key before it. Only a key's own
   * handler calls it: a render never starts another.
   */
  protected settle(): void {
    this.app.tick();
  }

  /** A key that moves through an open list. */
  protected static moves(event: KeyboardEvent): boolean {
    return LIST_MOVES.includes(event.key);
  }

  /** A key an input method is composing with, such as the Enter that ends a composition: the text box's own, never the list's. */
  protected static composing(event: KeyboardEvent): boolean {
    return isComposing(event);
  }
}

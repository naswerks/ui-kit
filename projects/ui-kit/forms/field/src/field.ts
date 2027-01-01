import { isPlatformServer } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  type AfterViewChecked,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChild,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  addAriaIds,
  NAS_FIELD_CONTROL,
  NasAriaIds,
  NasGlyph,
  NasIds,
  NasTestId,
  removeAriaIds,
  testIdOf,
  type NasFieldControl,
  type NasFieldFrame,
  ɵinjectWords as injectWords,
} from '@naswerks/ui-kit/core';

// What a field shows: the control to edit (`editable`); a placeholder the control's size while its value loads (`loading`); the value
// as the record prints it, no box and no required mark (`preview`); or the value where the control was, under a muted label
// (`read-only`). An error is no state of its own: it shows on an editable field from the control's state.
/** What a field shows: `editable` for the control, `loading` for a placeholder, or `preview` and `read-only` for the value as text. */
export type NasFieldState = 'editable' | 'loading' | 'preview' | 'read-only';

/** The size of a field: `md` for forms or `sm` for small spaces. */
export type NasFieldSize = 'md' | 'sm';

/** Where the label stands: above the control (`vertical`) or beside it (`horizontal`). */
export type NasFieldOrientation = 'vertical' | 'horizontal';

/**
 * The pieces' classes by size: whole literals, so the stylesheet build sees every one. The loading placeholder is a control's
 * height, which daisyUI makes from `--size-field`: ten of it at `md`, eight at `sm`.
 */
const LOOK: Readonly<Record<NasFieldSize, { box: string; label: string; hint: string; error: string; text: string; loading: string }>> = {
  md: {
    box: 'fieldset',
    label: 'fieldset-legend',
    hint: 'fieldset-label',
    error: 'text-xs',
    text: 'min-h-10 py-2',
    loading: 'h-[calc(var(--size-field,0.25rem)*10)]',
  },
  sm: {
    box: 'flex flex-col gap-1',
    label: 'text-xs font-medium',
    hint: 'text-xs text-base-content/70',
    error: 'text-xs',
    text: 'min-h-8 py-1 text-sm',
    loading: 'h-[calc(var(--size-field,0.25rem)*8)]',
  },
};

/**
 * The label beside the control, from the `sm` breakpoint up: two columns, the label in the first at the width
 * `--nas-field-label-width` gives (10rem unless set), the control, the hint and the error in the second. The label is as tall as a
 * control's first line, so its words stand level with the control's. Narrower than `sm`, the label is above, as it is in `vertical`.
 */
const BESIDE: Readonly<Record<NasFieldSize, { box: string; label: string; rest: string }>> = {
  md: {
    box: 'sm:grid-cols-[var(--nas-field-label-width,10rem)_minmax(0,1fr)] sm:items-start sm:gap-x-4',
    label: 'sm:col-start-1 sm:row-start-1 sm:mb-0 sm:min-h-10 sm:justify-start sm:py-0',
    rest: 'sm:col-start-2',
  },
  sm: {
    box: 'sm:grid sm:grid-cols-[var(--nas-field-label-width,10rem)_minmax(0,1fr)] sm:items-start sm:gap-x-4',
    label: 'sm:col-start-1 sm:row-start-1 sm:flex sm:min-h-8 sm:items-center',
    rest: 'sm:col-start-2',
  },
};

/** The elements a `<label for>` names; any other takes its name from the label through `aria-labelledby`. */
const LABELABLE = 'button, input, meter, output, progress, select, textarea';
/** A group of boxes, whose hint and error describe it as a whole. */
const GROUP = '[role="group"], [role="radiogroup"]';

/** The ids the frame has added to an element's `aria-describedby` or `aria-labelledby`, so it takes back only its own. */
interface Tie {
  readonly attribute: 'aria-describedby' | 'aria-labelledby';
  readonly element: HTMLElement;
  readonly ids: readonly string[];
}

/** A field's error in words, by the kinds Angular's validators report, when the error carries no message of its own. */
const FIELD_ERRORS: Readonly<Record<string, string>> = {
  required: 'Required',
  email: 'Enter an email address',
  min: 'Too small',
  max: 'Too large',
  minLength: 'Too short',
  maxLength: 'Too long',
  minlength: 'Too short',
  maxlength: 'Too long',
  pattern: 'Invalid format',
  parse: 'Invalid format',
  integer: 'Enter a whole number',
};

/**
 * Adds a label, hint and error message to a form control.
 *
 * It reads the
 * control it holds through `NAS_FIELD_CONTROL`: every value control of the kit provides it, a host's own control provides it too, and
 * a native `input`, `textarea` or `select` gets it from `nasFieldInput`.
 *
 * The label names the element a person focuses (inside `nas-select`, its trigger), and the hint, the error and the reasons join that
 * element's description without replacing its own. Around several boxes the label names their list or their group: native radio
 * buttons make the frame their group (`role="radiogroup"`), named, described, required and invalid as one. The required mark
 * follows the label; the control says `aria-required` itself. The error shows once a person has been in the field and changed it, or
 * once the form has been submitted (`submitted`): the error's own words, else the kit's word for its kind. It is the
 * first of the control's errors, or each of them on a line of its own with `allErrors`. A text box may carry a
 * leading glyph (`[field-leading]`) and a clear button (`clearable`). In preview and read-only the value is drawn as text, its line
 * breaks kept.
 */
@Component({
  selector: 'nas-field',
  imports: [NasAriaIds, NasGlyph, NasTestId],
  templateUrl: './field.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasField implements NasFieldFrame, AfterViewChecked {
  /** The label. */
  readonly label = input.required<string>();
  /** A short hint below the control. @default null */
  readonly hint = input<string | null>(null);
  /** What to show: `editable`, `loading`, `preview` or `read-only`. @default 'editable' */
  readonly state = input<NasFieldState>('editable');
  /** Whether the form was submitted, so errors show right away. @default false */
  readonly submitted = input(false, { transform: booleanAttribute });
  /** Shows every error, each on its own line, instead of only the first. @default false */
  readonly allErrors = input(false, { transform: booleanAttribute });
  /** Shows a clear button in a text input. @default false */
  readonly clearable = input(false, { transform: booleanAttribute });
  /** The size. @default 'md' */
  readonly size = input<NasFieldSize>('md');
  /** Puts the label above the control (`vertical`) or beside it (`horizontal`). @default 'vertical' */
  readonly orientation = input<NasFieldOrientation>('vertical');
  /** The test ID. The clear button is `{id}-clear` and the error is `{id}-error`. @default null */
  readonly testId = input<string | null>(null);

  /** The control to use, if it isn't inside the field. @default null */
  readonly fieldControl = input<NasFieldControl | null>(null);

  private readonly found = contentChild(NAS_FIELD_CONTROL, { descendants: true });
  protected readonly control = computed(() => this.fieldControl() ?? this.found() ?? null);
  protected readonly words = injectWords('field', {
    clear: 'Clear',
    error: (kind) => FIELD_ERRORS[kind] ?? 'Invalid value',
    disabledBecause: 'Not available:',
  });
  private readonly ids = inject(NasIds);
  private readonly base = this.ids.next('nas-field');
  protected readonly labelId = `${this.base}-label`;
  protected readonly hintId = `${this.base}-hint`;
  protected readonly errorId = `${this.base}-error`;
  protected readonly reasonsId = `${this.base}-reasons`;

  /** Each piece's classes, as one string: its size's, and those that put the label beside the control while it stands there. */
  protected readonly look = computed(() => {
    const look = LOOK[this.size()];
    const beside = this.orientation() === 'horizontal' ? BESIDE[this.size()] : null;
    const rest = beside ? ` ${beside.rest}` : '';
    return {
      box: beside ? `${look.box} ${beside.box}` : look.box,
      label: beside ? `${look.label} ${beside.label}` : look.label,
      control: beside?.rest ?? '',
      hint: look.hint + rest,
      error: look.error + rest,
      text: look.text + rest,
      loading: look.loading + rest,
    };
  });
  protected readonly status = computed(() => this.control()?.fieldStatus() ?? null);
  /** The id of the element the label names with `for`; null where it names a list, a tree or a group instead. */
  protected readonly controlId = signal<string | null>(null);
  /** The control is a set of radio buttons, whose group the frame is. */
  protected readonly radios = signal(false);
  private readonly content = viewChild.required<ElementRef<HTMLElement>>('content');
  /** The required mark: on an editable or loading field whose control is required; never in a preview. */
  protected readonly showRequired = computed(
    () => !!this.status()?.required && (this.state() === 'editable' || this.state() === 'loading'),
  );
  /** Whether the error is showing. */
  readonly errorShown = computed(() => {
    const status = this.status();
    return !!status?.invalid && this.state() === 'editable' && ((status.touched && status.dirty) || this.submitted());
  });
  /**
   * The error, in words: the first, or with `allErrors` each on a line of its own; null while none shows, or when the control says it is
   * invalid and not why.
   */
  protected readonly error = computed(() => {
    const errors = this.errorShown() ? (this.status()?.errors ?? []) : [];
    const shown = this.allErrors() ? errors : errors.slice(0, 1);
    return shown.map((error) => error.message || this.words.error(error.kind)).join('\n') || null;
  });
  protected readonly reasons = computed(() => {
    const status = this.status();
    return status?.disabled && status.disabledReasons.length > 0 ? status.disabledReasons.join(' ') : null;
  });
  protected readonly text = computed(() => this.status()?.displayText ?? '');
  /** The control holds no value: a mark for a stylesheet, with the required mark and the invalid one. */
  protected readonly empty = computed(() => {
    const status = this.status();
    return !!status && !status.displayText;
  });
  protected readonly canClear = computed(() => {
    const status = this.status();
    return (
      this.clearable() &&
      this.state() === 'editable' &&
      !!this.control()?.clear &&
      !!status?.displayText &&
      !status.disabled &&
      !status.readonly
    );
  });
  protected readonly clearId = computed(() => testIdOf(this.testId(), 'clear'));
  protected readonly errorTestId = computed(() => testIdOf(this.testId(), 'error'));

  private readonly server = isPlatformServer(inject(PLATFORM_ID));
  /** What the frame has tied to the control: its label's id, and its hint's, its error's and its reasons'. */
  private ties: readonly Tie[] = [];

  constructor() {
    // The control the frame reads hears it, wherever on the page it stands, and hears when the frame reads it no longer.
    effect((onCleanup) => {
      const frames = this.control()?.fieldFrames;
      if (frames) onCleanup(frames.add(this));
    });
    afterRenderEffect(() => this.tieControl());
  }

  /** A server runs nothing after a render: there the words are tied as the control is drawn, so the page it sends has them already. */
  ngAfterViewChecked(): void {
    if (this.server) this.tieControl();
  }

  /** Points the label at the control the frame reads, and has the hint, the error and the reasons describe it. */
  private tieControl(): void {
    const control = this.control();
    const element = control?.focusTarget() ?? null;
    const describing = [
      this.hint() ? this.hintId : null,
      this.error() ? this.errorId : null,
      this.reasons() ? this.reasonsId : null,
    ].filter((id): id is string => id !== null);
    const content = this.content().nativeElement;
    untracked(() => {
      const radios = !!element?.matches('input[type="radio"]');
      const named = radios ? content : (control?.labelTarget?.() ?? element);
      const pointed = named !== null && named === element && named.matches(LABELABLE);
      this.tie([
        { attribute: 'aria-labelledby', element: pointed ? null : named, ids: [this.labelId] },
        { attribute: 'aria-describedby', element: radios || named?.matches(GROUP) ? named : element, ids: describing },
      ]);
      if (pointed && !named.id) named.id = `${this.base}-control`;
      this.radios.set(radios);
      this.controlId.set(pointed ? named.id : null);
    });
  }

  /** Ties the frame's words to the control, added to the element's own lists and never in their place; what no longer holds is undone. */
  private tie(wanted: readonly (Omit<Tie, 'element'> & { readonly element: HTMLElement | null })[]): void {
    for (const { element, attribute, ids } of this.ties) removeAriaIds(element, attribute, ids);
    this.ties = wanted.filter((tie): tie is Tie => tie.element !== null && tie.ids.length > 0);
    for (const { element, attribute, ids } of this.ties) addAriaIds(element, attribute, ids);
  }

  /** A press on a label that points at no box (a list's, a tree's, a set of radios') goes to the control, as on any label. */
  protected onLabel(event: Event): void {
    if (this.controlId() !== null || (event.target as Element).closest('a, button')) return;
    event.preventDefault();
    this.control()?.focusTarget()?.focus();
  }

  protected clear(): void {
    this.control()?.clear?.();
  }
}

import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  forwardRef,
  inject,
  input,
  model,
  viewChild,
} from '@angular/core';
import { transformedValue, type FormValueControl } from '@angular/forms/signals';
import { NAS_VALUE_CONTROL, NasTestId, type NasFieldError, type NasValueControl, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasControlState } from '@naswerks/ui-kit/forms/common';
import { NasField } from '@naswerks/ui-kit/forms/field';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { configChoices, configValue, type NasConfigFieldModel, type NasConfigValue } from './config-field-model';

/** A box's text the field cannot take: what the box shows, and why (`integer`, a fraction; `parse`, no number at all). */
interface Refused {
  readonly shown: string;
  readonly kind: 'integer' | 'parse';
}

/** The field's value, or the text the person typed that is none. */
interface Typed {
  readonly value: NasConfigValue;
  readonly refused: Refused | null;
}

/**
 * Shows the right control for a setting: text, number, toggle or choice.
 *
 * An edit is taken typed as its
 * field (`configValue`); a read-only field shows its value and never changes. A number box's text that is no number of the field's (a
 * fraction in a whole-number field) stays in the box as an error, and the value stays as it was. What a form adds beside the label (a
 * badge) projects into `[field-badges]`.
 *
 * A form control: its `value` is the field's, two-way, read from the model when nothing binds it; it binds through `[formField]`,
 * a reactive `FormControl`, `[(ngModel)]` or `[(value)]`; a person's edit is `committed` (typing in a box is `typing`), and a value
 * the program set fires nothing.
 */
@Component({
  selector: 'nas-config-field',
  imports: [NasField, NasSelect, NasTestId],
  templateUrl: './config-field.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'noteEntered()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    // Whatever acts on a control by its element edits the field through here, as a person's edit does.
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasConfigField) },
    { provide: NasControlState, useExisting: forwardRef(() => NasConfigField) },
  ],
})
export class NasConfigField extends NasControlState implements FormValueControl<NasConfigValue | undefined>, NasValueControl {
  /** The setting to show. */
  readonly field = input.required<NasConfigFieldModel>();
  /** The value. Without it, the value in `field` is used. Two-way. */
  readonly value = model<NasConfigValue | undefined>(undefined);
  /** The test ID of the control. @default null */
  readonly testId = input<string | null>(null);
  /** Whether the form was submitted, so errors show right away. @default false */
  readonly submitted = input(false, { transform: booleanAttribute });
  /** The shortest text allowed. @default undefined */
  readonly minLength = input<number | undefined>(undefined);
  /** The longest text allowed. @default undefined */
  readonly maxLength = input<number | undefined>(undefined);
  /** The patterns the text has to match. @default [] */
  readonly pattern = input<readonly RegExp[]>([]);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** The value shown: the bound one, else the model's. */
  protected readonly current = computed(() => {
    const value = this.value();
    return value === undefined ? this.field().value : value;
  });
  /** What the person typed, read as the field's value; a text that is none is an error the form hears too. */
  private readonly typed = transformedValue<NasConfigValue | undefined, Typed>(this.value, {
    parse: ({ value, refused }) => (refused ? { error: { kind: refused.kind } } : { value: value === this.current() ? undefined : value }),
    format: () => ({ value: this.current(), refused: null }),
  });
  /** The text a box shows: what the person typed while the field cannot take it, else the value. */
  protected readonly shown = computed(() => this.typed().refused?.shown ?? String(this.current() ?? ''));
  private readonly none = injectWords('configField', { none: '(none)' }).none;
  protected readonly options = computed(() => (this.field().kind === 'choice' ? configChoices(this.field(), this.none) : []));
  protected readonly picked = computed(() => {
    const value = this.current();
    return typeof value === 'string' ? value : '';
  });
  protected readonly locked = computed(() => !this.changeable() || this.field().readonly === true);
  /** A whole-number box steps by one unless the field says otherwise. */
  protected readonly step = computed(() => this.field().step ?? (this.field().kind === 'integer' ? 1 : null));
  protected readonly selectTestId = computed(() => this.testId());

  private readonly select = viewChild(NasSelect);
  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');

  constructor() {
    super();
    // A value the program set, over text that is no number: the box still holds the text, which its `value` does not show as a change.
    afterRenderEffect(() => {
      const box = this.box()?.nativeElement;
      if (!this.typed().refused && box?.validity?.badInput) box.value = this.shown();
    });
  }

  protected override parseErrors(): readonly NasFieldError[] {
    const { refused } = this.typed();
    return refused ? [{ kind: refused.kind }] : [];
  }

  /** Moves focus to the control. */
  focus(options?: FocusOptions): void {
    if (this.field().kind === 'choice') this.select()?.focus(options);
    else this.box()?.nativeElement.focus(options);
  }

  /** The element that a field's label points to. */
  override focusTarget(): HTMLElement | null {
    return this.field().kind === 'choice' ? (this.select()?.focusTarget() ?? null) : (this.box()?.nativeElement ?? null);
  }

  /** The value as the record prints it: a choice's label, a flag's word, a number or the text. */
  protected override displayText(): string {
    const value = this.current();
    if (this.field().kind === 'choice') return this.options().find((option) => option.value === this.picked())?.label ?? '';
    if (value === undefined || value === null) return '';
    return String(value);
  }

  /** The field draws its own frame, which reads it through this. */
  protected readonly self = this;

  protected onFocusOut(event: FocusEvent): void {
    if (NasControlState.leaves(this.host, event)) this.noteLeft();
  }

  /** A person types in a box: the field is changing, not yet changed. */
  protected onTyping(): void {
    if (!this.locked()) this.noteChange(false);
  }

  /** A box settled on its text: taken as the field's value, or kept in the box as an error. */
  protected onChange(event: Event): void {
    const box = event.target as HTMLInputElement;
    if (this.locked()) return;
    // A number box keeps text that is no number to itself: its value is empty, and its validity says so.
    const bad = !!box.validity?.badInput;
    if (!bad && this.edit(box.value)) {
      box.value = this.shown();
      return;
    }
    const refused: Refused = bad ? { shown: this.shown(), kind: 'parse' } : { shown: box.value, kind: 'integer' };
    this.typed.set({ value: this.current(), refused });
  }

  /**
   * An edit, the one path a person's edit (the toggle's change, a box's change, the select's pick) and the value door both take:
   * the raw value typed as its field and taken; false when the field refuses it (read-only, disabled, or not of its type).
   */
  protected edit(raw: string | boolean): boolean {
    if (this.locked()) return false;
    const value = configValue(this.field(), raw);
    if (value === undefined) return false;
    const changed = value !== this.current();
    this.typed.set({ value, refused: null });
    if (changed) this.noteChange(true);
    return true;
  }

  /** Whether the value can't be changed right now. */
  get valueDisabled(): boolean {
    return this.locked();
  }

  /** The values that can be picked: the choices, or `true` and `false`. */
  get choiceWords(): readonly string[] {
    const kind = this.field().kind;
    if (kind === 'choice')
      return this.options()
        .filter((o) => !o.disabled)
        .map((o) => o.label);
    return kind === 'flag' ? ['true', 'false'] : [];
  }

  /** Sets the value from a text. */
  writeValueText(text: string): boolean {
    if (this.locked()) return false;
    const kind = this.field().kind;
    let taken: boolean;
    if (kind === 'choice') taken = this.select()?.writeValueText(text) ?? false;
    else if (kind === 'flag') taken = text === 'true' || text === 'false' ? this.edit(text === 'true') : false;
    else taken = this.edit(text);
    if (taken) this.noteTouched();
    return taken;
  }
}

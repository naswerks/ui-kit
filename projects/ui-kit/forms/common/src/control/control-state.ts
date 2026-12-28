import { Directive, booleanAttribute, computed, inject, input, output, signal } from '@angular/core';
import { NgControl } from '@angular/forms';
import type { DisabledReason, ValidationError, WithOptionalFieldTree } from '@angular/forms/signals';
import { NasFieldFrames, type NasFieldControl, type NasFieldError, type NasFieldStatus } from '@naswerks/ui-kit/core';

// What every value control of the kit takes from a form, and what it tells one: Angular's form control contract, written once.
// A form's state arrives as inputs (each boolean one also as a plain attribute), and a person's change leaves through the
// control's `value` model; a value set by the program (from code, a form or `[(value)]`) fires nothing.
//
// For a form that saves by itself, every control also says what a person is doing: `typing` (a change while typing), `committed`
// (a change when a choice is final), `entered` and `left` (focus in and out of the control), and `active`, true while a person is
// using it (focused, or its panel open). `touch` fires when focus leaves, which marks the field touched.
/** What all form controls have in common: the state from the form as inputs, and outputs for what the user does. */
@Directive()
export abstract class NasControlState implements NasFieldControl {
  /** Disables the control. @default false */
  readonly disabled = input(false, { transform: booleanAttribute });
  /** Why the control is disabled. @default [] */
  readonly disabledReasons = input<readonly WithOptionalFieldTree<DisabledReason>[]>([]);
  /** Makes the control read-only. @default false */
  readonly readonly = input(false, { transform: booleanAttribute });
  /** Hides the control. @default false */
  readonly hidden = input(false, { transform: booleanAttribute });
  /** Whether the value is invalid. @default false */
  readonly invalid = input(false, { transform: booleanAttribute });
  /** Whether the value is being checked. @default false */
  readonly pending = input(false, { transform: booleanAttribute });
  /** Whether the user has left the control. @default false */
  readonly touched = input(false, { transform: booleanAttribute });
  /** Whether the user has changed the value. @default false */
  readonly dirty = input(false, { transform: booleanAttribute });
  /** Whether a value is required. @default false */
  readonly required = input(false, { transform: booleanAttribute });
  /** The errors. @default [] */
  readonly errors = input<readonly WithOptionalFieldTree<ValidationError>[]>([]);
  /** The name of the form field. @default '' */
  readonly name = input<string>('');

  /** The field was touched: the user left the control, or other code set its value. */
  readonly touch = output<void>();
  /** The user is typing. */
  readonly typing = output<void>();
  /** The change is final: an option was picked, or the user left a text input. */
  readonly committed = output<void>();
  /** The control got focus. */
  readonly entered = output<void>();
  /** The control lost focus. */
  readonly left = output<void>();

  /** The fields that use this control. */
  readonly fieldFrames = new NasFieldFrames();
  /** Whether one of Angular's form directives binds the control (`[formField]`, a reactive one, `[(ngModel)]`). */
  private readonly inForm = inject(NgControl, { self: true, optional: true }) !== null;
  private readonly focused = signal(false);
  private readonly touchedHere = signal(false);
  private readonly dirtyHere = signal(false);

  /** Whether the user is in the control right now. */
  readonly active = computed(() => this.focused() || this.isOpen());

  /**
   * Whether the field counts as touched: a form that binds the control says so, and its word alone counts, so a form's reset is the
   * control's; with no form, a person left the control since the last `reset()`.
   */
  protected readonly isTouched = computed(() => this.touched() || (!this.inForm && this.touchedHere()));
  /** Whether the field counts as dirty, by the same rule: a person changed the value. */
  protected readonly isDirty = computed(() => this.dirty() || (!this.inForm && this.dirtyHere()));
  /**
   * True exactly while the field's error is shown to the person, which is when the control says `aria-invalid` and wears the error
   * look. For a control a field frame reads, that is while the frame shows it: the control is touched and dirty, or the form is
   * submitted. For any other, on its own or in a frame that reads another control, it is while the control is invalid and touched.
   * False on a required control nobody has been in, and after a reset.
   */
  protected readonly errorShown = computed(
    () => this.fieldFrames.errorShown() ?? ((this.invalid() || this.parseErrors().length > 0) && this.isTouched()),
  );
  /** Whether a person may change the value now. */
  protected readonly changeable = computed(() => !this.disabled() && !this.readonly());

  // The control's state as a field frame shows it (`nas-field`): the form's required, invalid, errors and disabled reasons, touched
  // and dirty as they count here, and the value as a record prints it. Text a person typed that is no value of the control's is an
  // error of it and a change by them, first among its errors.
  /** The state of the control, for a field to read. */
  readonly fieldStatus = computed<NasFieldStatus>(() => {
    const typed = this.parseErrors();
    return {
      required: this.required(),
      invalid: this.invalid() || typed.length > 0,
      touched: this.isTouched(),
      dirty: this.isDirty() || typed.length > 0,
      disabled: this.disabled(),
      readonly: this.readonly(),
      errors: [
        ...typed,
        ...this.errors()
          .filter((error) => !typed.some((own) => own.kind === error.kind))
          .map((error) => ({ kind: error.kind, message: error.message })),
      ],
      disabledReasons: this.disabledReasons()
        .map((reason) => reason.message ?? '')
        .filter(Boolean),
      displayText: this.displayText(),
    };
  });

  /** The element that a field's label points to. */
  focusTarget(): HTMLElement | null {
    return null;
  }

  /** The value as a record prints it: what a field frame's preview and read-only states draw. */
  protected displayText(): string {
    return '';
  }

  /** The errors of text a person typed that is no value of the control's (a date half typed); the value stays as it was. */
  protected parseErrors(): readonly NasFieldError[] {
    return [];
  }

  /** Whether the control's panel is open; a control with a panel answers it. */
  protected isOpen(): boolean {
    return false;
  }

  /** Moves focus to the control. */
  abstract focus(options?: FocusOptions): void;

  /** Clears the touched and dirty state of a control that isn't in a form. The value stays. */
  reset(): void {
    this.touchedHere.set(false);
    this.dirtyHere.set(false);
  }

  /** Focus came into the control from outside it. */
  protected noteEntered(): void {
    if (this.focused()) return;
    this.focused.set(true);
    this.entered.emit();
  }

  /** Focus left the control for somewhere outside it. */
  protected noteLeft(): void {
    if (!this.focused()) return;
    this.focused.set(false);
    this.touchedHere.set(true);
    this.left.emit();
    this.touch.emit();
  }

  /** A change through the value door is a person's: the field is touched, as when focus leaves after a pick. */
  protected noteTouched(): void {
    this.touchedHere.set(true);
    this.touch.emit();
  }

  /** A person changed the value: `typing` while it is still being typed, `committed` once the choice is final. */
  protected noteChange(final: boolean): void {
    this.dirtyHere.set(true);
    if (final) this.committed.emit();
    else this.typing.emit();
  }

  /** A focus event's move left the host element (`focusout` to an element outside it, or to nothing). */
  protected static leaves(host: Element, event: FocusEvent): boolean {
    const next = event.relatedTarget;
    return !(next instanceof Node) || !host.contains(next);
  }
}

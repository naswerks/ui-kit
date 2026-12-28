import { DestroyRef, Directive, ElementRef, type OnInit, afterEveryRender, computed, forwardRef, inject, signal } from '@angular/core';
import { NgControl, Validators } from '@angular/forms';
import { FormField } from '@angular/forms/signals';
import { NAS_FIELD_CONTROL, NasFieldFrames, type NasFieldControl, type NasFieldError, type NasFieldStatus } from '@naswerks/ui-kit/core';

type NativeField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** A reactive or template-driven form's errors (an object by kind) as the frame's list. */
function errorsOf(errors: Record<string, unknown> | null | undefined): NasFieldError[] {
  return Object.entries(errors ?? {}).map(([kind, detail]) => {
    const message =
      detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string' ? detail.message : undefined;
    return message ? { kind, message } : { kind };
  });
}

/** The words of the labels around or beside a box, the frame's own label left out. */
function wordsBeside(box: HTMLInputElement): string {
  return [...(box.labels ?? [])]
    .filter((label) => label.dataset['part'] !== 'field-label')
    .map((label) => label.textContent?.trim() ?? '')
    .join(' ');
}

/**
 * Makes a native input, textarea or select work inside a field.
 *
 * It
 * reads the field's state off Angular's own form directive on the same element (signal forms' `[formField]`, a reactive
 * `[formControl]` or `formControlName`, or `[(ngModel)]`), or off the element itself with no form, and says `aria-required` and, while
 * its error shows, `aria-invalid`: with the frame that reads it, or, where none does, once a person has left it wrong. Radio buttons
 * each take it, and their frame, which is their group, says both for them.
 */
@Directive({
  selector: 'input[nasFieldInput], textarea[nasFieldInput], select[nasFieldInput]',
  providers: [{ provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasFieldInput) }],
  host: {
    '[attr.aria-required]': '(!radio && fieldStatus().required) || null',
    '[attr.aria-invalid]': '(!radio && errorShown()) || null',
    '(input)': 'touch()',
    '(change)': 'touch()',
    '(blur)': 'leave()',
  },
})
export class NasFieldInput implements NasFieldControl, OnInit {
  private readonly element = inject<ElementRef<NativeField>>(ElementRef).nativeElement;
  private readonly signalField = inject(FormField, { optional: true, self: true });
  private readonly ngControl = inject(NgControl, { optional: true, self: true });
  private readonly destroyRef = inject(DestroyRef);
  /** The fields that use this input. */
  readonly fieldFrames = new NasFieldFrames();
  /** Bumped by every event, and every render, that may move the state a form or the element keeps outside signals. */
  private readonly seen = signal(0);
  private readonly changedHere = signal(false);
  private readonly leftHere = signal(false);

  /** The state of the input. */
  readonly fieldStatus = computed<NasFieldStatus>(() => {
    this.seen();
    const field = this.signalField?.state();
    if (field) {
      return {
        required: field.required(),
        invalid: field.invalid(),
        touched: field.touched(),
        dirty: field.dirty(),
        disabled: field.disabled(),
        readonly: field.readonly(),
        errors: field.errors().map((error) => ({ kind: error.kind, message: error.message })),
        disabledReasons: field
          .disabledReasons()
          .map((reason) => reason.message ?? '')
          .filter(Boolean),
        displayText: this.text(),
      };
    }
    const control = this.ngControl?.control;
    if (control) {
      return {
        required: control.hasValidator(Validators.required) || this.element.required,
        invalid: control.invalid,
        touched: control.touched,
        dirty: control.dirty,
        disabled: control.disabled,
        readonly: this.lockedByElement(),
        errors: errorsOf(control.errors),
        disabledReasons: [],
        displayText: this.text(),
      };
    }
    const valid = this.element.validity?.valid ?? true;
    return {
      required: this.element.required,
      invalid: !valid,
      touched: this.leftHere(),
      dirty: this.changedHere(),
      disabled: this.element.disabled,
      readonly: this.lockedByElement(),
      errors: valid ? [] : [{ kind: this.element.validity?.valueMissing ? 'required' : 'pattern' }],
      disabledReasons: [],
      displayText: this.text(),
    };
  });

  /** Whether the input says it is wrong now: while a frame that reads it shows its error, or, where none does, once it is left wrong. */
  protected readonly errorShown = computed(
    () => this.fieldFrames.errorShown() ?? (this.fieldStatus().invalid && this.fieldStatus().touched),
  );

  constructor() {
    // A value, a `readonly` or a `required` the page sets on the element fires no event: what the element holds is compared after each
    // render, and read again where it moved.
    let held = '';
    afterEveryRender({
      read: () => {
        const now = this.held();
        if (now === held) return;
        held = now;
        this.seen.update((n) => n + 1);
      },
    });
  }

  ngOnInit(): void {
    // Signal forms' field is read as signals; only a reactive or template-driven form's control is heard through its events.
    const control = this.signalField ? null : this.ngControl?.control;
    if (!control?.events) return;
    const subscription = control.events.subscribe(() => this.seen.update((n) => n + 1));
    this.destroyRef.onDestroy(() => subscription.unsubscribe());
  }

  /** The input is a radio button, one of the set its frame holds as a group. */
  protected get radio(): boolean {
    return this.element.type === 'radio';
  }

  /** The element that gets focus. */
  focusTarget(): HTMLElement | null {
    return this.radio ? (this.ticked() ?? this.element) : this.element;
  }

  /** Clears the input and keeps focus there. */
  clear(): void {
    this.element.value = '';
    this.element.dispatchEvent(new Event('input', { bubbles: true }));
    this.element.focus();
  }

  protected touch(): void {
    this.changedHere.set(true);
    this.seen.update((n) => n + 1);
  }

  protected leave(): void {
    this.leftHere.set(true);
    this.seen.update((n) => n + 1);
  }

  /** The value as a record prints it: a select's chosen option's words, a ticked box's own words, a password as dots, else the text. */
  private text(): string {
    const element = this.element;
    if (element.tagName === 'SELECT') return (element as HTMLSelectElement).selectedOptions?.[0]?.text?.trim() ?? '';
    if (this.radio) {
      const ticked = this.ticked();
      return ticked ? wordsBeside(ticked) || ticked.value : '';
    }
    if (element.type === 'checkbox') {
      const box = element as HTMLInputElement;
      return wordsBeside(box) ? (box.checked ? wordsBeside(box) : '') : String(box.checked);
    }
    if (element.type === 'password') return element.value ? '••••••••' : '';
    return element.value ?? '';
  }

  /** The ticked radio button among those of the same frame. */
  private ticked(): HTMLInputElement | null {
    const set = this.element.closest('nas-field')?.querySelectorAll<HTMLInputElement>('input[type="radio"]') ?? [];
    return [...set].find((radio) => radio.checked) ?? null;
  }

  private lockedByElement(): boolean {
    return (this.element as HTMLInputElement).readOnly === true;
  }

  /** What the element itself holds of the field's state, as one text to compare. */
  private held(): string {
    const element = this.element;
    return [this.text(), element.required, element.disabled, this.lockedByElement(), element.validity?.valid].join('\n');
  }
}

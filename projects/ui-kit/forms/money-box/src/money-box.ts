import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  LOCALE_ID,
  computed,
  forwardRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { NAS_FIELD_CONTROL, NAS_UI_KIT, NAS_VALUE_CONTROL, NasTestId, type NasValueControl } from '@naswerks/ui-kit/core';
import {
  NasControlState,
  ɵnumberMarks as numberMarks,
  ɵparseTyped as parseTyped,
  ɵrefusalOf as refusalOf,
  ɵshowTypedNow as showTypedNow,
  ɵtakenText as takenText,
  ɵtypedText as typedText,
  ɵungroupedText as ungroupedText,
  type NasNumberRefusal,
} from '@naswerks/ui-kit/forms/common';

/**
 * An input for an amount of money.
 *
 * While a person types it shows the number
 * as typed; as they leave, it shows the number in the host's format: `format`, else `provideUiKit({ formats: { money } })`, which by
 * default groups the number by the locale with `decimals` places and names no currency, since the currency is the host's. Typing is
 * held to `digits` before the point and `decimals` after it: a keystroke past either, a second point or a letter changes nothing. A
 * minus is taken only when `min` allows a number under zero; `min` and `max` are the form's bounds, which its validators hold. A
 * keystroke or a paste the box refuses is `refused`, with the reason; the box shows nothing itself.
 *
 * An amount that came past those limits (`3.14159` with two places) shows whole while it is edited, and can be shortened and changed:
 * an edit only never adds to what is past them. A paste may be grouped, by the locale or as `1,234.50`, and carry spaces and a
 * currency sign. A value the program sets shows at once, while a person is in the box too.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`. Typing is `typing`; the
 * amount as the person leaves the box is `committed`; a value the program set fires neither.
 */
@Component({
  selector: 'nas-money-box',
  imports: [NasTestId],
  templateUrl: './money-box.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'onFocusIn()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasMoneyBox) },
    { provide: NasControlState, useExisting: forwardRef(() => NasMoneyBox) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasMoneyBox) },
  ],
})
export class NasMoneyBox extends NasControlState implements FormValueControl<number | null>, NasValueControl {
  /** The amount, or null if it's empty. Two-way. */
  readonly value = model<number | null>(null);
  /** The most digits before the decimal point. @default 13 */
  readonly digits = input<number>(13);
  /** The most digits after the decimal point. @default 2 */
  readonly decimals = input<number>(2);
  /** The smallest amount allowed. Set it to 0 or more to block the minus sign. @default undefined */
  readonly min = input<number | undefined>(undefined);
  /** The largest amount allowed. @default undefined */
  readonly max = input<number | undefined>(undefined);
  /** Formats the amount when the user leaves the input. @default null */
  readonly format = input<((value: number, decimals: number) => string) | null>(null);
  /** The placeholder. @default '' */
  readonly placeholder = input<string>('');
  /** A label, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);
  /** The input refused what the user typed or pasted. The value says why. */
  readonly refused = output<NasNumberRefusal>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kit = inject(NAS_UI_KIT);
  private readonly marks = numberMarks(inject(LOCALE_ID));
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  /** The box has focus: it shows the number as typed. */
  private readonly editing = signal(false);
  /** The text a person has typed, kept while they type so a half-typed amount (`12.`) stays as it is; a new value from outside replaces it. */
  private readonly typed = linkedSignal(() => typedText(this.value(), this.marks));
  /**
   * What a person changed since they entered: the amount before their first change, and the amount of their last one. Leaving
   * commits a change of theirs that still stands; a amount the program set in between is not theirs, and is where their next
   * change starts from.
   */
  private edit: { readonly before: number | null; readonly last: number | null } | null = null;

  /** The text the box shows: as typed while focused; formatted once left. */
  protected readonly text = computed(() => (this.editing() ? this.typed() : this.displayText()));

  /** The element that a field's label points to. */
  override focusTarget(): HTMLElement | null {
    return this.box().nativeElement;
  }

  /** The amount in the host's format. */
  protected override displayText(): string {
    const value = this.value();
    if (value === null || value === undefined || !Number.isFinite(value)) return '';
    return (this.format() ?? this.kit.formats.money)(value, this.decimals());
  }

  /** Moves focus to the input. */
  focus(options?: FocusOptions): void {
    this.box().nativeElement.focus(options);
  }

  /** Why a person may not make the text this, or null: it is an amount within the limits, or no further past them than the text it replaces. */
  private refusal(text: string): NasNumberRefusal | null {
    return refusalOf(text, this.typed(), { digits: this.digits(), decimals: this.decimals(), min: this.min() }, this.marks);
  }

  protected onFocusIn(): void {
    if (!this.editing()) {
      const text = typedText(this.value(), this.marks);
      this.typed.set(text);
      this.editing.set(true);
      // In the box now, and not at the next draw: a draw would drop the selection a browser makes of a box a person tabs into.
      showTypedNow(this.box().nativeElement, text);
    }
    this.noteEntered();
  }

  /** A keystroke or a paste: kept when the text is still an amount being typed; put back when it is not, and `refused` says why. */
  protected onInput(event: Event): void {
    const why: NasNumberRefusal[] = [];
    const text = takenText(event, this.typed(), this.marks, (next) => {
      if (!this.changeable()) return false;
      const refusal = this.refusal(next);
      if (refusal) why.push(refusal);
      return refusal === null;
    });
    if (text !== null) this.write(text, false);
    else if (why[0]) this.refused.emit(why[0]);
  }

  /** Takes a text as the amount, as a person's change. */
  private write(text: string, final: boolean): void {
    const now = this.value();
    const next = parseTyped(text, this.marks);
    if (next !== now) {
      this.edit = { before: this.edit?.last === now ? this.edit.before : now, last: next };
      this.value.set(next);
      this.noteChange(final);
    }
    this.typed.set(text);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!NasControlState.leaves(this.host, event)) return;
    this.editing.set(false);
    const now = this.value();
    const changed = this.edit !== null && this.edit.last === now && this.edit.before !== now;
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

  /** Sets the amount from a text. */
  writeValueText(text: string): boolean {
    const plain = ungroupedText(text, this.marks);
    if (!this.changeable() || this.refusal(plain) !== null) return false;
    this.write(plain, true);
    this.edit = null;
    this.noteTouched();
    return true;
  }
}

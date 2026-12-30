import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  LOCALE_ID,
  booleanAttribute,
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
import {
  NAS_FIELD_CONTROL,
  NAS_VALUE_CONTROL,
  NasTestId,
  testIdOf,
  ɵinjectWords as injectWords,
  type NasValueControl,
} from '@naswerks/ui-kit/core';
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

/** The steps each key takes: one for an arrow, ten for Page Up and Page Down. */
const KEY_STEPS: Readonly<Record<string, number | undefined>> = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 };

/**
 * An input for a number.
 *
 * A text box that takes digits alone: a keystroke past `digits` before the point or `decimals` after it, a second point or a letter
 * changes nothing, and a minus is taken only when `min` allows a number under zero. The arrow keys change the number by `step`,
 * Page Up and Page Down by ten steps, and Home and End go to `min` and `max` where they are set; with `stepper`, a button on each
 * side does a step too. A step is held to `min`, `max` and `decimals`. Typing is not held to `min` and `max`: they are the form's
 * bounds, which its validators hold. A keystroke or a paste the box refuses is `refused`, with the reason; the box shows nothing
 * itself.
 *
 * While a person types, the box shows the number as typed; as they leave it shows the same digits, or the host's `format` of them.
 * A number that came past the limits shows whole while it is edited, and can be shortened and changed. A paste may be grouped, by
 * the locale or as `1,234.5`. A value the program sets shows at once, while a person is in the box too.
 *
 * A form control: it binds through `[formField]`, a reactive `FormControl`, `[(ngModel)]` or `[(value)]`. A change while the box
 * has focus is `typing`, and the number as the person leaves the box is `committed`; a step from a button while focus is elsewhere
 * is `committed` at once. A value the program set fires neither.
 */
@Component({
  selector: 'nas-number-box',
  imports: [NasTestId],
  templateUrl: './number-box.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.hidden]': 'hidden() || null',
    '(focusin)': 'onFocusIn()',
    '(focusout)': 'onFocusOut($event)',
  },
  providers: [
    { provide: NAS_VALUE_CONTROL, useExisting: forwardRef(() => NasNumberBox) },
    { provide: NasControlState, useExisting: forwardRef(() => NasNumberBox) },
    { provide: NAS_FIELD_CONTROL, useExisting: forwardRef(() => NasNumberBox) },
  ],
})
export class NasNumberBox extends NasControlState implements FormValueControl<number | null>, NasValueControl {
  /** The number, or null if it's empty. Two-way. */
  readonly value = model<number | null>(null);
  /** The most digits before the decimal point. @default 15 */
  readonly digits = input<number>(15);
  /** The most digits after the decimal point. @default 0 */
  readonly decimals = input<number>(0);
  /** The smallest number allowed. Set it to 0 or more to block the minus sign. @default undefined */
  readonly min = input<number | undefined>(undefined);
  /** The largest number allowed. @default undefined */
  readonly max = input<number | undefined>(undefined);
  /** How much an arrow key or a button changes the number. @default 1 */
  readonly step = input<number>(1);
  /** Formats the number when the user leaves the input. @default null */
  readonly format = input<((value: number) => string) | null>(null);
  /** Shows a button on each side to decrease and increase the number. @default false */
  readonly stepper = input(false, { transform: booleanAttribute });
  /** The placeholder. @default '' */
  readonly placeholder = input<string>('');
  /** A label, for screen readers. Not needed inside a field. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. The buttons are `{id}-decrease` and `{id}-increase`. @default null */
  readonly testId = input<string | null>(null);
  /** The input refused what the user typed or pasted. The value says why. */
  readonly refused = output<NasNumberRefusal>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly marks = numberMarks(inject(LOCALE_ID));
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  protected readonly words = injectWords('numberBox', { decrease: 'Decrease', increase: 'Increase' });
  /** The box has focus: it shows the number as typed. */
  private readonly editing = signal(false);
  /** The text a person has typed, kept while they type so a half-typed number (`12.`) stays as it is; a new value from outside replaces it. */
  private readonly typed = linkedSignal(() => typedText(this.value(), this.marks));
  /**
   * What a person changed since they entered: the number before their first change, and the number of their last one. Leaving
   * commits a change of theirs that still stands; a number the program set in between is not theirs, and is where their next
   * change starts from.
   */
  private edit: { readonly before: number | null; readonly last: number | null } | null = null;

  /** The text the box shows: as typed while focused; in the host's format, where it gives one, once left. */
  protected readonly text = computed(() => (this.editing() ? this.typed() : this.displayText()));
  /**
   * The keypad a phone shows: digits, with a point where the box takes places. A box that takes a minus asks for none, since a
   * phone's number keypads have no minus key.
   */
  protected readonly keypad = computed(() => {
    const min = this.min();
    if (min === undefined || min < 0) return null;
    return this.decimals() > 0 ? 'decimal' : 'numeric';
  });
  protected readonly decreaseId = computed(() => testIdOf(this.testId(), 'decrease'));
  protected readonly increaseId = computed(() => testIdOf(this.testId(), 'increase'));

  /** The element that a field's label points to. */
  override focusTarget(): HTMLElement | null {
    return this.box().nativeElement;
  }

  /** The number as the box shows it once left: the host's format of it, else its digits. */
  protected override displayText(): string {
    const value = this.value();
    if (value === null || value === undefined || !Number.isFinite(value)) return '';
    return this.format()?.(value) ?? typedText(value, this.marks);
  }

  /** Moves focus to the input. */
  focus(options?: FocusOptions): void {
    this.box().nativeElement.focus(options);
  }

  /** Why a person may not make the text this, or null: it is a number within the limits, or no further past them than the text it replaces. */
  private refusal(text: string): NasNumberRefusal | null {
    return refusalOf(text, this.typed(), { digits: this.digits(), decimals: this.decimals(), min: this.min() }, this.marks);
  }

  /** Whether a step that way would change the number: the box can be changed, and the number is not at that bound already. */
  protected canStep(direction: number): boolean {
    if (!this.changeable()) return false;
    const value = this.value();
    const bound = direction < 0 ? this.min() : this.max();
    return value === null || bound === undefined || (direction < 0 ? value > bound : value < bound);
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

  /** A keystroke or a paste: kept when the text is still a number being typed; put back when it is not, and `refused` says why. */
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

  /**
   * The arrows step, Page Up and Page Down take ten steps, and Home and End go to the least and the most where one is set. A key held
   * with Shift or another modifier is the text box's own: it selects or moves in the text.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (!this.changeable() || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
    const steps = KEY_STEPS[event.key];
    const bound = event.key === 'Home' ? this.min() : event.key === 'End' ? this.max() : undefined;
    const next = steps !== undefined ? this.stepped(steps) : bound;
    if (next === undefined) return;
    event.preventDefault();
    this.take(next);
  }

  /** A button's step. A press on it leaves focus where it is, so with focus elsewhere the step is a change made whole. */
  protected onStep(direction: number): void {
    if (!this.canStep(direction)) return;
    this.take(this.stepped(direction));
  }

  /** The number a count of steps away, held to the least, the most and the places. An empty box steps from zero. */
  private stepped(steps: number): number {
    const places = Math.max(0, this.decimals());
    const next = Number(((this.value() ?? 0) + steps * this.step()).toFixed(Math.min(places, 100)));
    const min = this.min();
    const max = this.max();
    return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, next));
  }

  /** Takes a number as a person's change: typing while they are in the box, final when the change came from a button outside it. */
  private take(next: number): void {
    const text = typedText(next, this.marks);
    if (this.editing()) {
      this.write(text, false);
      return;
    }
    const changed = next !== this.value();
    this.write(text, true);
    this.edit = null;
    if (changed) this.noteTouched();
  }

  /** Takes a text as the number, as a person's change. */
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

  /** Sets the number from a text. */
  writeValueText(text: string): boolean {
    const plain = ungroupedText(text, this.marks);
    if (!this.changeable() || this.refusal(plain) !== null) return false;
    this.write(plain, true);
    this.edit = null;
    this.noteTouched();
    return true;
  }
}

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
  signal,
  viewChild,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';
import { NAS_FIELD_CONTROL, NAS_UI_KIT, NAS_VALUE_CONTROL, NasTestId, type NasValueControl } from '@naswerks/ui-kit/core';
import { NasControlState } from '@naswerks/ui-kit/forms/common';

/** How a locale writes a number: its decimal point, and the mark between its thousands. */
function marksOf(locale: string): { readonly point: string; readonly group: string } {
  try {
    const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
    const mark = (type: 'decimal' | 'group') => parts.find((part) => part.type === type)?.value;
    return { point: mark('decimal') ?? '.', group: mark('group') ?? ',' };
  } catch {
    return { point: '.', group: ',' };
  }
}

/** A number in plain digits, never in powers of ten (`1e-7`), which nobody could edit as an amount. */
function plainDigits(value: number): string {
  const sign = value < 0 ? '-' : '';
  const [digits = '', power] = String(Math.abs(value)).split('e');
  if (power === undefined) return sign + digits;
  const [whole = '', part = ''] = digits.split('.');
  const places = Number(power);
  return sign + (places > 0 ? whole + part.padEnd(places, '0') : `0.${'0'.repeat(-places - 1)}${whole}${part}`);
}

/** What an amount is written with that is no part of its number: spaces, apostrophes, currency signs and invisible direction marks. */
const DRESSING = /[\s'’\p{Sc}\p{Cf}]/gu;
/** Digits parted into groups: three at the end, and two or three in each before it. */
const GROUPED = /^\d{1,3}(?:\D\d{2,3})*\D\d{3}$/;

/** An amount as typed, taken apart: whether it has a minus and a point, and its digits on each side of the point. */
interface Amount {
  readonly minus: boolean;
  readonly point: boolean;
  readonly whole: string;
  readonly part: string;
}

/**
 * An input for an amount of money.
 *
 * While a person types it shows the number
 * as typed; as they leave, it shows the number in the host's format: `format`, else `provideUiKit({ formats: { money } })`, which by
 * default groups the number by the locale with `decimals` places and names no currency, since the currency is the host's. Typing is
 * held to `digits` before the point and `decimals` after it: a keystroke past either, a second point or a letter changes nothing. A
 * minus is taken only when `min` allows a number under zero; `min` and `max` are the form's bounds, which its validators hold.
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

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly kit = inject(NAS_UI_KIT);
  private readonly marks = marksOf(inject(LOCALE_ID));
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  /** The box has focus: it shows the number as typed. */
  private readonly editing = signal(false);
  /** The text a person has typed, kept while they type so a half-typed amount (`12.`) stays as it is; a new value from outside replaces it. */
  private readonly typed = linkedSignal(() => this.raw(this.value()));
  /** The amount before a person's first change since they entered: what `committed` compares with as they leave. */
  private before: number | null | undefined = undefined;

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

  /** The amount as typed text: the locale's point, no grouping. */
  private raw(value: number | null): string {
    if (value === null || value === undefined || !Number.isFinite(value)) return '';
    return plainDigits(value).replace('.', this.marks.point);
  }

  /** A text as an amount being typed (the locale's point or a dot), taken apart; null when it is none. */
  private amount(text: string): Amount | null {
    const match = /^(-?)(\d*)(\D?)(\d*)$/.exec(text);
    if (!match) return null;
    const [, minus, whole = '', point, part = ''] = match;
    if (point && point !== '.' && point !== this.marks.point) return null;
    return { minus: !!minus, point: !!point, whole, part };
  }

  /** Whether a person may make the text this: an amount within the limits, or no further past them than the text it replaces. */
  private takes(text: string): boolean {
    const next = this.amount(text);
    if (!next) return false;
    const now = this.amount(this.typed());
    const min = this.min();
    return (
      (!next.minus || min === undefined || min < 0 || !!now?.minus) &&
      (!next.point || this.decimals() > 0 || !!now?.point) &&
      next.whole.length <= Math.max(this.digits(), now?.whole.length ?? 0) &&
      next.part.length <= Math.max(this.decimals(), now?.part.length ?? 0)
    );
  }

  /**
   * A pasted amount as a person would type it here: its spaces, currency sign and grouping gone, its point the locale's. Of two
   * marks (`1,234.50`, `1.234,50`) the last is the point. One mark alone is the locale's grouping when it parts the digits as
   * grouping does, else a point.
   */
  private ungrouped(text: string): string {
    const bare = text.replace(DRESSING, '').replace('\u2212', '-');
    const { point, group } = this.marks;
    const [first, second, third] = [...new Set(bare.match(/[^\d-]/g))];
    const known = (mark: string | undefined) => mark === undefined || ['.', ',', point, group].includes(mark);
    if (first === undefined || third !== undefined || !known(first) || !known(second)) return bare;
    const at = second === undefined ? bare.length : bare.indexOf(second);
    const whole = bare.slice(0, at);
    const grouped = (second !== undefined || first === group) && GROUPED.test(whole.replace('-', ''));
    if (!grouped) return bare;
    return whole.replaceAll(first, '') + (second === undefined ? '' : point + bare.slice(at + 1));
  }

  /** Typed text as an amount: null for an empty box or one that holds no number yet (a lone minus). */
  private parse(text: string): number | null {
    return /\d/.test(text) ? Number(text.replace(this.marks.point, '.')) : null;
  }

  protected onFocusIn(): void {
    if (!this.editing()) {
      const text = this.raw(this.value());
      this.typed.set(text);
      this.editing.set(true);
      this.showNow(text);
    }
    this.noteEntered();
  }

  /**
   * Puts the text to edit in the box as a person enters, and not at the next draw. A browser selects the text of a box a person
   * tabs into, and a text that replaced it afterwards would drop that selection: the next key would add to the old amount.
   */
  private showNow(text: string): void {
    const box = this.box().nativeElement;
    if (box.value === text) return;
    const whole = box.value.length > 0 && box.selectionStart === 0 && box.selectionEnd === box.value.length;
    box.value = text;
    if (whole) box.setSelectionRange?.(0, text.length);
  }

  /** A keystroke or a paste: kept when the text is still an amount being typed, put back when it is not. */
  protected onInput(event: Event): void {
    const box = event.target as HTMLInputElement;
    // A keystroke is read as it stands: only text that came whole (a paste, a drop, the browser's own filling) may be grouped.
    const byKey = /^(insertText|insertComposition|delete|history)/.test((event as InputEvent).inputType ?? '');
    const text = byKey ? box.value : this.ungrouped(box.value);
    if (!this.changeable() || !this.takes(text)) {
      const caret = Math.max(0, (box.selectionStart ?? 0) - (box.value.length - this.typed().length));
      box.value = this.typed();
      box.setSelectionRange?.(caret, caret);
      return;
    }
    if (text !== box.value) box.value = text;
    this.write(text, false);
  }

  /** Takes a text as the amount, as a person's change. */
  private write(text: string, final: boolean): void {
    const now = this.value();
    const next = this.parse(text);
    if (next !== now) {
      if (this.before === undefined) this.before = now;
      this.value.set(next);
      this.noteChange(final);
    }
    this.typed.set(text);
  }

  protected onFocusOut(event: FocusEvent): void {
    if (!NasControlState.leaves(this.host, event)) return;
    this.editing.set(false);
    const changed = this.before !== undefined && this.before !== this.value();
    this.before = undefined;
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
    const plain = this.ungrouped(text);
    if (!this.changeable() || !this.takes(plain)) return false;
    this.write(plain, true);
    this.before = undefined;
    this.noteTouched();
    return true;
  }
}

// A number as a person types it in a text box: the rules the money box and the number box share. Plain functions over text, with no
// Angular in them: the locale's marks, a number as editable text, the text taken apart, which text a keystroke may make and why
// another is refused, a pasted number with its grouping gone, and the text read back as a number.

/** How a locale writes a number: its decimal point, and the mark between its thousands. */
export interface NasNumberMarks {
  readonly point: string;
  readonly group: string;
}

/** The marks of a locale, or a dot and a comma for one the browser does not know. */
export function numberMarks(locale: string): NasNumberMarks {
  try {
    const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
    const mark = (type: 'decimal' | 'group') => parts.find((part) => part.type === type)?.value;
    return { point: mark('decimal') ?? '.', group: mark('group') ?? ',' };
  } catch {
    return { point: '.', group: ',' };
  }
}

/** A number in plain digits, never in powers of ten (`1e-7`), which nobody could edit. */
export function plainDigits(value: number): string {
  const sign = value < 0 ? '-' : '';
  const [digits = '', power] = String(Math.abs(value)).split('e');
  if (power === undefined) return sign + digits;
  const [whole = '', part = ''] = digits.split('.');
  const places = Number(power);
  return sign + (places > 0 ? whole + part.padEnd(places, '0') : `0.${'0'.repeat(-places - 1)}${whole}${part}`);
}

/** A number as the text a person edits: the locale's point, no grouping; empty for no number. */
export function typedText(value: number | null | undefined, marks: NasNumberMarks): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  return plainDigits(value).replace('.', marks.point);
}

/** What a number is written with that is no part of it: spaces, apostrophes, currency signs and invisible direction marks. */
const DRESSING = /[\s'’\p{Sc}\p{Cf}]/gu;
/** Digits parted into groups: three at the end, and two or three in each before it. */
const GROUPED = /^\d{1,3}(?:\D\d{2,3})*\D\d{3}$/;

/** A number as typed, taken apart: whether it has a minus and a point, and its digits on each side of the point. */
interface TypedNumber {
  readonly minus: boolean;
  readonly point: boolean;
  readonly whole: string;
  readonly part: string;
}

/** A text as a number being typed (the locale's point or a dot), taken apart; null when it is none. */
function typedParts(text: string, marks: NasNumberMarks): TypedNumber | null {
  const match = /^(-?)(\d*)(\D?)(\d*)$/.exec(text);
  if (!match) return null;
  const [, minus, whole = '', point, part = ''] = match;
  if (point && point !== '.' && point !== marks.point) return null;
  return { minus: !!minus, point: !!point, whole, part };
}

/** What a box of typed digits holds a person to: the most digits before the point and after it, and the least number. */
export interface NasTypedLimits {
  readonly digits: number;
  readonly decimals: number;
  /** A minus is taken only when this allows a number under zero. */
  readonly min: number | undefined;
}

/**
 * Why a number input refused what the user typed or pasted: `not-a-number` for text that is no number, `minus` for a minus sign
 * where `min` is 0 or more, `digits` for more digits before the decimal point than `digits`, and `decimals` for more digits after
 * it than `decimals`, or a decimal point where `decimals` is 0.
 */
export type NasNumberRefusal = 'not-a-number' | 'minus' | 'digits' | 'decimals';

/**
 * Why a person may not make the text this, or null when they may: it is a number within the limits, or no further past them than
 * the text it replaces (`now`). A number that came past the limits can so be shortened and changed, and never lengthened.
 */
export function refusalOf(text: string, now: string, limits: NasTypedLimits, marks: NasNumberMarks): NasNumberRefusal | null {
  const next = typedParts(text, marks);
  if (!next) return 'not-a-number';
  const held = typedParts(now, marks);
  if (next.minus && limits.min !== undefined && !(limits.min < 0) && !held?.minus) return 'minus';
  if (next.whole.length > Math.max(limits.digits, held?.whole.length ?? 0)) return 'digits';
  const pointRefused = next.point && !(limits.decimals > 0) && !held?.point;
  if (pointRefused || next.part.length > Math.max(limits.decimals, held?.part.length ?? 0)) return 'decimals';
  return null;
}

/** Whether a person may make the text this: `refusalOf` finds no reason against it. */
export function takesTyped(text: string, now: string, limits: NasTypedLimits, marks: NasNumberMarks): boolean {
  return refusalOf(text, now, limits, marks) === null;
}

/**
 * A pasted number as a person would type it: its spaces, currency sign and grouping gone, its point the locale's. Of two marks
 * (`1,234.50`, `1.234,50`) the last is the point. One mark alone is the locale's grouping when it parts the digits as grouping
 * does, else a point.
 */
export function ungroupedText(text: string, marks: NasNumberMarks): string {
  const bare = text.replace(DRESSING, '').replace('\u2212', '-');
  const { point, group } = marks;
  const [first, second, third] = [...new Set(bare.match(/[^\d-]/g))];
  const known = (mark: string | undefined) => mark === undefined || ['.', ',', point, group].includes(mark);
  if (first === undefined || third !== undefined || !known(first) || !known(second)) return bare;
  const at = second === undefined ? bare.length : bare.indexOf(second);
  const whole = bare.slice(0, at);
  const grouped = (second !== undefined || first === group) && GROUPED.test(whole.replace('-', ''));
  if (!grouped) return bare;
  return whole.replaceAll(first, '') + (second === undefined ? '' : point + bare.slice(at + 1));
}

/** Typed text as a number: null for an empty box or one that holds no number yet (a lone minus). */
export function parseTyped(text: string, marks: NasNumberMarks): number | null {
  return /\d/.test(text) ? Number(text.replace(marks.point, '.')) : null;
}

/**
 * What an input event leaves in a box of typed digits: the text to take, or null when the box was put back as it stood, its caret
 * where the keystroke found it. A keystroke is read as it stands; only text that came whole (a paste, a drop, the browser's own
 * filling) may be grouped.
 */
export function takenText(event: Event, now: string, marks: NasNumberMarks, takes: (text: string) => boolean): string | null {
  const box = event.target as HTMLInputElement;
  const byKey = /^(insertText|insertComposition|delete|history)/.test((event as InputEvent).inputType ?? '');
  const text = byKey ? box.value : ungroupedText(box.value, marks);
  if (!takes(text)) {
    const caret = Math.max(0, (box.selectionStart ?? 0) - (box.value.length - now.length));
    box.value = now;
    box.setSelectionRange?.(caret, caret);
    return null;
  }
  if (text !== box.value) box.value = text;
  return text;
}

/**
 * Puts the text to edit in a box as a person enters it, and not at the next draw. A browser selects the text of a box a person tabs
 * into, and a text that replaced it afterwards would drop that selection: the next key would add to what the box held.
 */
export function showTypedNow(box: HTMLInputElement, text: string): void {
  if (box.value === text) return;
  const whole = box.value.length > 0 && box.selectionStart === 0 && box.selectionEnd === box.value.length;
  box.value = text;
  if (whole) box.setSelectionRange?.(0, text.length);
}

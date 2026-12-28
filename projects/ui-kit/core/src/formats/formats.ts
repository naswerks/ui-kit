/**
 * The general formatters: the figures every value kind writes. Each writes its figure with the number format it is handed, and its
 * unit in the words it is handed. The kit's parts hand them the ones `provideUiKit` holds (`formats.number`, which defaults from
 * Angular's `LOCALE_ID`, and `words.units`); called bare they write as `en-US` does. The whole parts of an age and of a duration
 * (`3m 19s`) are plain digits. Each answers null for an absent input: a value nobody measured is not a zero.
 */

/** A function that formats a number. */
export type NasNumberFormat = (value: number, digits?: { readonly min?: number; readonly max?: number }) => string;

/** The units the format functions use. */
export interface NasUnitWords {
  readonly percent: string;
  readonly bytes: string;
  readonly kibibytes: string;
  readonly mebibytes: string;
  readonly gibibytes: string;
  readonly tebibytes: string;
  readonly microseconds: string;
  readonly milliseconds: string;
  readonly seconds: string;
  readonly minutes: string;
  readonly hours: string;
  readonly days: string;
}

/** The unit words a formatter writes when it is handed none. */
export const EN_UNITS: NasUnitWords = {
  percent: '%',
  bytes: 'B',
  kibibytes: 'KiB',
  mebibytes: 'MiB',
  gibibytes: 'GiB',
  tebibytes: 'TiB',
  microseconds: 'µs',
  milliseconds: 'ms',
  seconds: 's',
  minutes: 'm',
  hours: 'h',
  days: 'd',
};

/** One unit's word: the one given, else the kit's. */
const word = (units: Partial<NasUnitWords>, unit: keyof NasUnitWords): string => units[unit] ?? EN_UNITS[unit];

/** A locale's own way to write a number: no least places and at most three, unless a use asks; a least above the most wins. */
export function numbersIn(locale: string): NasNumberFormat {
  const made = new Map<string, Intl.NumberFormat>();
  return (value, digits) => {
    const min = digits?.min ?? 0;
    const max = Math.max(min, digits?.max ?? 3);
    const key = `${min}-${max}`;
    let format = made.get(key);
    if (!format) {
      format = new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: max });
      made.set(key, format);
    }
    return format.format(value);
  };
}

const enUs: NasNumberFormat = /* @__PURE__ */ numbersIn('en-US');

/** A day with no time and no zone, as a record writes it: its year, its month and its day. */
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** A day with no time, as it is written; null for any other value. It is the same day in every time zone. */
function dayOnly(value: string | number | Date): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return DAY_ONLY.test(text) ? text : null;
}

/** A day, or a day and a time, written with no zone: what a date box holds. */
const NO_ZONE = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/;

/** A day, or a day and a time, written with no zone; null for any other value. It reads as it is written in every time zone. */
export function zoneless(value: string | number | Date): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return NO_ZONE.test(text) ? text : null;
}

/** Milliseconds since 1970 written as digits; four digits are a year. */
const EPOCH_DIGITS = /^-?\d{5,}$/;

/**
 * The moment a value names: an ISO string, or milliseconds since 1970 as a number or its digits. A day with no time begins at the
 * reader's own midnight. Null where the value names none.
 */
export function momentOf(value: string | number): Date | null {
  const day = dayOnly(value);
  const digits = typeof value === 'string' && EPOCH_DIGITS.test(value.trim());
  const at = new Date(day ? `${day}T00:00` : digits ? Number(value) : value);
  return Number.isNaN(at.getTime()) ? null : at;
}

const absent = (value: number | null | undefined): value is null | undefined =>
  value === null || value === undefined || !Number.isFinite(value);

/** Rounded to at most `places`. A unit is chosen from the rounded figure, so 1,048,575 bytes is `1 MiB` and never `1024 KiB`. */
const rounded = (value: number, places: number): number => Number(value.toFixed(places));

/** How far a server's clock may run ahead of the browser's before its moments count as in the future, in milliseconds. */
const CLOCK_SKEW_MS = 60_000;

// How long ago a moment was, as `12s`, `5m`, `3h` or `2d`, in the words `ago` gives it (`5m ago` by default). A moment in the
// future has no age: null. One up to a minute ahead reads `0s`, since the clocks of a server and a browser differ by seconds.
/** Returns how long ago something was, such as `5m ago`. Returns null without a date, or if it's more than a minute in the future. */
export function ageOf(
  moment: string | number | null | undefined,
  now: number = Date.now(),
  ago: (age: string) => string = (age) => `${age} ago`,
  units: Partial<NasUnitWords> = EN_UNITS,
): string | null {
  const at = moment === null || moment === undefined ? null : momentOf(moment);
  if (!at || now - at.getTime() < -CLOCK_SKEW_MS) return null;
  const seconds = Math.max(0, Math.floor((now - at.getTime()) / 1000));
  if (seconds < 60) return ago(`${seconds}${word(units, 'seconds')}`);
  if (seconds < 3600) return ago(`${Math.floor(seconds / 60)}${word(units, 'minutes')}`);
  if (seconds < 86400) return ago(`${Math.floor(seconds / 3600)}${word(units, 'hours')}`);
  return ago(`${Math.floor(seconds / 86400)}${word(units, 'days')}`);
}

/** Formats a number with at most two decimals, such as `1,234` or `2.5`. */
export function formatCount(count: number | null | undefined, number: NasNumberFormat = enUs): string | null {
  return absent(count) ? null : number(rounded(count, 2));
}

/** Formats a fraction as a percentage: 0.873 becomes `87.3%`. */
export function formatPercent(
  fraction: number | null | undefined,
  number: NasNumberFormat = enUs,
  units: Partial<NasUnitWords> = EN_UNITS,
): string | null {
  return absent(fraction) ? null : `${number(Math.round(fraction * 1000) / 10)}${word(units, 'percent')}`;
}

/** Formats a number of bytes, such as `512 MiB`. */
export function formatBytes(
  bytes: number | null | undefined,
  number: NasNumberFormat = enUs,
  units: Partial<NasUnitWords> = EN_UNITS,
): string | null {
  if (absent(bytes)) return null;
  const words = (['bytes', 'kibibytes', 'mebibytes', 'gibibytes', 'tebibytes'] as const).map((each) => word(units, each));
  let size = Math.max(0, bytes);
  let unit = 0;
  while (rounded(size, 1) >= 1024 && unit < words.length - 1) {
    size /= 1024;
    unit++;
  }
  return `${number(rounded(size, unit > 0 && size < 10 ? 2 : 1))} ${words[unit]}`;
}

/** Formats microseconds, such as `320 µs` or `1.2 ms`. */
export function formatMicroseconds(
  us: number | null | undefined,
  number: NasNumberFormat = enUs,
  units: Partial<NasUnitWords> = EN_UNITS,
): string | null {
  if (absent(us)) return null;
  const v = Math.max(0, us);
  if (Math.round(v) < 1000) return `${number(Math.round(v))} ${word(units, 'microseconds')}`;
  if (rounded(v / 1000, 1) < 1000) return `${number(rounded(v / 1000, 1))} ${word(units, 'milliseconds')}`;
  return `${number(rounded(v / 1_000_000, 1))} ${word(units, 'seconds')}`;
}

/** Formats milliseconds, such as `850 ms` or `1.2 s`. */
export function formatMilliseconds(
  ms: number | null | undefined,
  number: NasNumberFormat = enUs,
  units: Partial<NasUnitWords> = EN_UNITS,
): string | null {
  if (absent(ms)) return null;
  const v = Math.max(0, ms);
  if (Math.round(v) < 1000) return `${number(Math.round(v))} ${word(units, 'milliseconds')}`;
  return `${number(rounded(v / 1000, 1))} ${word(units, 'seconds')}`;
}

/** Formats a duration in milliseconds, such as `3m 19s` or `16h 32m`. */
export function formatDurationMs(
  ms: number | null | undefined,
  number: NasNumberFormat = enUs,
  units: Partial<NasUnitWords> = EN_UNITS,
): string | null {
  if (absent(ms)) return null;
  const v = Math.max(0, ms);
  if (Math.round(v) < 1000) return `${number(Math.round(v))}${word(units, 'milliseconds')}`;
  const s = rounded(v / 1000, 1);
  if (s < 60) return `${number(s, { min: 1, max: 1 })}${word(units, 'seconds')}`;
  const whole = Math.round(v / 1000);
  const two = (part: number) => String(part).padStart(2, '0');
  if (whole < 3600) return `${Math.floor(whole / 60)}${word(units, 'minutes')} ${two(whole % 60)}${word(units, 'seconds')}`;
  return `${Math.floor(whole / 3600)}${word(units, 'hours')} ${two(Math.floor((whole % 3600) / 60))}${word(units, 'minutes')}`;
}

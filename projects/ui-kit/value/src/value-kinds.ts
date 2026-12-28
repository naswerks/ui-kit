import { InjectionToken, inject, type Provider } from '@angular/core';
import {
  ageOf,
  formatBytes,
  formatCount,
  formatDurationMs,
  formatMicroseconds,
  formatMilliseconds,
  formatPercent,
  ɵmomentOf as momentOf,
  type NasFormats,
  type NasNumberFormat,
  type NasUnitWords,
} from '@naswerks/ui-kit/core';

/** The name of a format. An unknown name shows the value as text. */
export type NasValueKind = string;

/** What a format can use besides the value. */
export interface NasValueContext {
  /** The unit set on the component, or null. */
  readonly unit: string | null;
  /** The hover text set on the component, or null. */
  readonly title: string | null;
  /** The number and date formats. */
  readonly formats: NasFormats;
  /** The names of the units. */
  readonly units: NasUnitWords;
  /** Writes an age, such as "5m ago". */
  readonly ago: (age: string) => string;
  /** Writes a long duration. */
  readonly duration: (hours: number, minutes: number, seconds: number) => string;
  /** The current time. */
  readonly now: number;
}

/** The classes for a value. */
export interface NasValueLook {
  readonly box: string;
  readonly figure?: string;
  readonly unit?: string;
  /** The unit to use if none is set. */
  readonly word?: string;
}

// One kind of value, defined once: its color by role, the words it shows (`format`), its look (`look`), the glyph beside it
// (`glyph`, a glyph's name and its classes), its hover (`hover`), its exact form where what it shows is shorter (`exact`, the
// value's accessible description, never text on the page), and whether it is a moment (`time`: drawn as `<time datetime>`).
/** A format: how a value is written and what it looks like, with an optional icon and hover text. */
export interface NasValueKindDef {
  /** The color class. */
  readonly color: string;
  readonly format: (value: string | number, at: NasValueContext) => string | null;
  readonly look: NasValueLook | ((unit: string | null) => NasValueLook);
  readonly glyph?: { readonly name: string; readonly look: string };
  readonly hover?: (value: string | number, at: NasValueContext) => string | null;
  /** The full value for screen readers, if the text on screen is shorter. */
  readonly exact?: (value: string | number, at: NasValueContext) => string | null;
  /** Whether the value is a date, so it's drawn in a `<time>` element. */
  readonly time?: true;
}

/** Whether a record holds no value here: null, undefined, empty text, or a figure that could not be worked out (0 / 0). */
export function isAbsent(value: string | number | null | undefined): boolean {
  return value === null || value === undefined || value === '' || (typeof value === 'number' && !Number.isFinite(value));
}

/** Returns the value as a number, or null if it isn't one. */
export function asNumber(value: string | number): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  return null;
}

/** The color of a figure that says how much: the second brand role. */
const SECOND = 'nas-text-secondary';

/** A figure alone in its color: a size, a percent. */
const figure = (color: string): NasValueLook => ({ box: `whitespace-nowrap font-semibold tabular-nums ${color}` });
/** A figure with a unit beside it, the unit small and muted ("172 turns"). */
const counted = (color: string): NasValueLook => ({
  box: 'inline-flex items-baseline gap-1 whitespace-nowrap tabular-nums',
  figure: `font-semibold ${color}`,
  unit: 'text-xs text-base-content/70',
});
/** A latency or a day: the ground's ink. */
const plain: NasValueLook = { box: 'whitespace-nowrap tabular-nums' };

/** A figure and its unit; text that is no number stays as written. */
const numeric =
  (write: (n: number | null, number: NasNumberFormat, units: NasUnitWords) => string | null) =>
  (value: string | number, at: NasValueContext) =>
    write(asNumber(value), at.formats.number, at.units) ?? String(value);
/** A moment in a format of the kit's; text that names no moment stays as written. */
const moment = (format: 'dateTime' | 'day') => (value: string | number, at: NasValueContext) =>
  momentOf(value) ? at.formats[format](value) : String(value);
/** A moment's age; none for a moment in the future. */
const age = (value: string | number, at: NasValueContext) => ageOf(value, at.now, at.ago, at.units);
/** A day's hover: the whole moment and its age. */
const dayHover = (value: string | number, at: NasValueContext) => {
  if (!momentOf(value)) return null;
  const ago = age(value, at);
  return at.formats.dateTime(value) + (ago ? ` · ${ago}` : '');
};

// The general kinds, each with one designed treatment, so a grid cell and a details row draw a kind the same way:
//
// - `count`: a bold figure in the second role's color, two decimals at most and the thousands marked, its unit small and muted
// - `percent`, `bytes`: figures in the second role's color, each in its unit
// - `duration`: milliseconds as `16h 32m`, behind a clock; its exact form to the second where it shows hours
// - `ms`, `microseconds`: a latency, in the ground's ink
// - `date`: a moment, short (`12/19/26, 3:04 PM`), its age on hover and as its exact form
// - `day`: a day (`Dec 19`; `Dec 19, 2025` in another year), the whole moment and its age on hover and as its exact form
// - `id`: monospace, muted, `#`-prefixed
// - `text`: plain
//
// Text a kind cannot read (a `percent` of "n/a", a `date` of "soon") shows as it is written.
/**
 * The built-in formats: count, percent, bytes, duration, ms, microseconds, date, day, id and text. `percent` takes a fraction, so
 * 0.5 is 50%, and `duration` takes milliseconds. A value that can't be read is shown as it is.
 */
export const NAS_GENERAL_VALUE_KINDS: Readonly<Record<string, NasValueKindDef>> = {
  count: {
    color: SECOND,
    format: (value, at) => {
      const n = asNumber(value);
      if (n === null) return String(value);
      // A count written with its sign ("+1": one more than shown) keeps it.
      const signed = typeof value === 'string' && value.trim().startsWith('+') && n > 0;
      return `${signed ? '+' : ''}${formatCount(n, (v) => at.formats.number(v, { max: 2 }))}`;
    },
    look: counted(SECOND),
  },
  percent: { color: SECOND, format: numeric(formatPercent), look: figure(SECOND) },
  bytes: { color: SECOND, format: numeric(formatBytes), look: figure(SECOND) },
  duration: {
    color: '',
    format: numeric(formatDurationMs),
    look: { box: 'inline-flex items-center gap-1 whitespace-nowrap tabular-nums', figure: '' },
    glyph: { name: 'clock', look: 'h-3.5 w-3.5 opacity-60' },
    exact: (value, at) => {
      const whole = Math.round((asNumber(value) ?? 0) / 1000);
      return whole < 3600 ? null : at.duration(Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60);
    },
  },
  ms: { color: '', format: numeric(formatMilliseconds), look: plain },
  microseconds: { color: '', format: numeric(formatMicroseconds), look: plain },
  date: {
    color: '',
    format: moment('dateTime'),
    // On a touch screen its age is a tap target, so the date is 24px tall by its own box.
    look: {
      box: 'whitespace-nowrap tabular-nums pointer-coarse:inline-block pointer-coarse:max-w-full pointer-coarse:truncate pointer-coarse:align-middle pointer-coarse:leading-6',
    },
    hover: age,
    exact: age,
    time: true,
  },
  day: {
    color: '',
    format: moment('day'),
    look: plain,
    hover: dayHover,
    exact: dayHover,
    time: true,
  },
  id: { color: '', format: (value) => `#${value}`, look: { box: 'font-mono text-xs text-base-content/70' } },
  text: { color: '', format: (value) => String(value), look: { box: '' } },
};

/** The registered formats. */
export const NAS_VALUE_KINDS = new InjectionToken<Readonly<Record<string, NasValueKindDef>>>('NAS_VALUE_KINDS', {
  providedIn: 'root',
  factory: () => NAS_GENERAL_VALUE_KINDS,
});

/** Adds your own formats for `nas-value`. */
export function provideValueKinds(kinds: Readonly<Record<string, NasValueKindDef>>): Provider[] {
  return [
    {
      provide: NAS_VALUE_KINDS,
      useFactory: () => ({ ...(inject(NAS_VALUE_KINDS, { skipSelf: true, optional: true }) ?? NAS_GENERAL_VALUE_KINDS), ...kinds }),
    },
  ];
}

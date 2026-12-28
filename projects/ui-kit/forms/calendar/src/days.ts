/*
 * The calendar's days. A day is written `yyyy-mm-dd` and a month `yyyy-mm`, as the browser's date input writes them, with a year
 * from 1000 to 9999, so two days compare as texts. Every sum is done on the year, the month and the day as numbers, in UTC: a day
 * is never read back as a time where the browser is, so it is the same day in every time zone.
 */

const DAY = /^[1-9]\d{3}-\d{2}-\d{2}$/;
const MONTH = /^[1-9]\d{3}-\d{2}$/;

/** A number in two digits. */
function two(value: number): string {
  return String(value).padStart(2, '0');
}

/** Midnight in UTC on a year, a month counted from 1 and a day. A day past the month's end, or before its first, counts on. */
function utc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

/** A moment's day in UTC, as `yyyy-mm-dd`. */
function written(at: Date): string {
  return `${at.getUTCFullYear()}-${two(at.getUTCMonth() + 1)}-${two(at.getUTCDate())}`;
}

/** A day's year, its month counted from 1 and its day of the month. */
function numbersOf(day: string): readonly [number, number, number] {
  return [Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10))];
}

/** The day a text names, as `yyyy-mm-dd`; a time after the day is left out. Null for a text that names no day of the calendar. */
export function dayOf(text: string | null | undefined): string | null {
  const day = (text ?? '').slice(0, 10);
  if (!DAY.test(day)) return null;
  const [year, month, date] = numbersOf(day);
  return written(utc(year, month, date)) === day ? day : null;
}

/** The month a text names, as `yyyy-mm`: a month, or a day of it. Null for a text that names none. */
export function monthOf(text: string | null | undefined): string | null {
  const month = (text ?? '').slice(0, 7);
  if (!MONTH.test(month)) return null;
  const number = Number(month.slice(5, 7));
  return number >= 1 && number <= 12 ? month : null;
}

/** The day so many days after a day, or before it; null past the years a day is written in. */
export function addDays(day: string, days: number): string | null {
  const [year, month, date] = numbersOf(day);
  return dayOf(written(utc(year, month, date + days)));
}

/**
 * The same day of the month so many months later, or earlier; the month's last day where it has no such day. Null past the years
 * a day is written in.
 */
export function addMonths(day: string, months: number): string | null {
  const [year, month, date] = numbersOf(day);
  const first = utc(year, month + months, 1);
  const last = utc(first.getUTCFullYear(), first.getUTCMonth() + 2, 0).getUTCDate();
  return dayOf(written(utc(first.getUTCFullYear(), first.getUTCMonth() + 1, Math.min(date, last))));
}

/** Every day of a month, in order. */
export function daysOf(month: string): readonly string[] {
  const last = utc(Number(month.slice(0, 4)), Number(month.slice(5, 7)) + 1, 0).getUTCDate();
  return Array.from({ length: last }, (_, i) => `${month}-${two(i + 1)}`);
}

/** Midnight in UTC on a day: what a formatter set to UTC writes as that day. */
export function utcOf(day: string): Date {
  const [year, month, date] = numbersOf(day);
  return utc(year, month, date);
}

/** A day's place in the week: 0 for Sunday to 6 for Saturday. */
export function weekdayOf(day: string): number {
  return utcOf(day).getUTCDay();
}

/** Today where the browser is, as `yyyy-mm-dd`: the clock's own year, month and day there. */
export function todayHere(): string {
  const now = new Date();
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** The clock's month in UTC, as `yyyy-mm`: at one moment, the same month on a server and in every browser. */
export function monthNow(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${two(now.getUTCMonth() + 1)}`;
}

/** A locale's id as `Intl` takes it; `en-US` for one it refuses. */
export function localeOf(id: string): string {
  try {
    return Intl.getCanonicalLocales(id.replace(/_/g, '-'))[0] ?? 'en-US';
  } catch {
    return 'en-US';
  }
}

/** A locale with its week's data, which a browser gives as a method or as a property. */
type LocaleWithWeek = Intl.Locale & {
  readonly getWeekInfo?: () => { readonly firstDay?: number };
  readonly weekInfo?: { readonly firstDay?: number };
};

/** The regions whose week starts on a Saturday, for a browser that gives no week's data. */
const SATURDAY_FIRST = 'AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY';
/** The regions whose week starts on a Sunday. Everywhere else it starts on a Monday. */
const SUNDAY_FIRST =
  'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW';

/** The first day of a locale's week: 0 for Sunday to 6 for Saturday. */
export function firstDayOf(locale: string): number {
  try {
    const held = new Intl.Locale(locale) as LocaleWithWeek;
    // Intl counts a week's days from 1 for Monday to 7 for Sunday.
    const first = (held.getWeekInfo?.() ?? held.weekInfo)?.firstDay;
    if (typeof first === 'number' && first >= 1 && first <= 7) return first % 7;
    const region = held.maximize().region ?? '';
    if (SATURDAY_FIRST.split(' ').includes(region)) return 6;
    return SUNDAY_FIRST.split(' ').includes(region) ? 0 : 1;
  } catch {
    return 1;
  }
}

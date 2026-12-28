import {
  ageOf,
  formatBytes,
  formatCount,
  formatDurationMs,
  formatMicroseconds,
  formatMilliseconds,
  formatPercent,
  numbersIn,
} from './formats';

describe('ageOf', () => {
  const now = Date.parse('2026-10-21T12:00:00Z');
  it('says how long ago, in the largest whole unit', () => {
    expect(ageOf('2026-10-21T11:59:30Z', now)).toBe('30s ago');
    expect(ageOf('2026-10-21T11:46:00Z', now)).toBe('14m ago');
    expect(ageOf('2026-10-21T09:00:00Z', now)).toBe('3h ago');
    expect(ageOf('2026-10-19T12:00:00Z', now)).toBe('2d ago');
    expect(ageOf(null, now)).toBeNull();
  });

  it('says it in the words it is handed', () => {
    expect(ageOf('2026-10-21T11:46:00Z', now, (age) => `il y a ${age}`)).toBe('il y a 14m');
  });

  it('a moment in the future has no age; one a few seconds ahead, by another clock, is new', () => {
    expect(ageOf('2026-10-22T12:00:00Z', now)).toBeNull();
    expect(ageOf('2026-10-21T12:01:01Z', now)).toBeNull();
    expect(ageOf('2026-10-21T12:00:05Z', now)).toBe('0s ago');
  });

  it('text that names no moment has no age', () => {
    expect(ageOf('n/a', now)).toBeNull();
  });

  it('takes milliseconds, as a number or as its digits', () => {
    expect(ageOf(now - 3_600_000, now)).toBe('1h ago');
    expect(ageOf(String(now - 3_600_000), now)).toBe('1h ago');
  });

  it("writes the unit it is handed, in every unit's place", () => {
    const units = { minutes: ' min', days: ' j' };
    expect(ageOf('2026-10-21T11:46:00Z', now, (age) => `il y a ${age}`, units)).toBe('il y a 14 min');
    expect(ageOf('2026-10-19T12:00:00Z', now, (age) => `il y a ${age}`, units)).toBe('il y a 2 j');
  });
});

describe('the general formatters: a count, a percent, a size, a latency, a duration', () => {
  it('a count marks its thousands and keeps two decimals at most', () => {
    expect([formatCount(12), formatCount(1234), formatCount(2.5), formatCount(3.0333333)]).toEqual(['12', '1,234', '2.5', '3.03']);
  });

  it('a count groups with the number format it is handed', () => {
    const de = new Intl.NumberFormat('de-DE');
    expect(formatCount(1234.5, (n) => de.format(n))).toBe('1.234,5');
  });

  it('a percent, a size in its binary unit, a latency exact under a second', () => {
    expect([formatPercent(0.873), formatPercent(1)]).toEqual(['87.3%', '100%']);
    expect([formatBytes(1_610_612_736), formatBytes(536_870_912), formatBytes(0), formatBytes(1536)]).toEqual([
      '1.5 GiB',
      '512 MiB',
      '0 B',
      '1.5 KiB',
    ]);
    expect([formatMilliseconds(12.4), formatMilliseconds(850), formatMilliseconds(1234)]).toEqual(['12 ms', '850 ms', '1.2 s']);
    expect([formatMicroseconds(320), formatMicroseconds(999.4), formatMicroseconds(1234), formatMicroseconds(2_500_000)]).toEqual([
      '320 µs',
      '999 µs',
      '1.2 ms',
      '2.5 s',
    ]);
    expect([formatDurationMs(850), formatDurationMs(2400), formatDurationMs(199_000), formatDurationMs(59_520_000)]).toEqual([
      '850ms',
      '2.4s',
      '3m 19s',
      '16h 32m',
    ]);
  });

  it('a figure is rounded before its unit is chosen: never 1024 of a unit, 1000 of one or 60 seconds', () => {
    expect([formatBytes(1_048_575), formatBytes(1_073_741_800), formatBytes(1023)]).toEqual(['1 MiB', '1 GiB', '1,023 B']);
    expect([formatMicroseconds(999.7), formatMicroseconds(999_960), formatMicroseconds(999_940)]).toEqual(['1 ms', '1 s', '999.9 ms']);
    expect([formatMilliseconds(999.6), formatMilliseconds(999.4)]).toEqual(['1 s', '999 ms']);
    expect([formatDurationMs(999.7), formatDurationMs(59_960), formatDurationMs(59_940), formatDurationMs(3_599_600)]).toEqual([
      '1.0s',
      '1m 00s',
      '59.9s',
      '1h 00m',
    ]);
  });

  it('each writes its figure with the number format it is handed, and its unit in the words it is handed', () => {
    const de = numbersIn('de-DE');
    expect([formatPercent(0.873, de), formatBytes(1_610_612_736, de), formatBytes(1023, de)]).toEqual(['87,3%', '1,5 GiB', '1.023 B']);
    expect([formatMicroseconds(1234, de), formatMilliseconds(1234, de), formatDurationMs(2400, de)]).toEqual(['1,2 ms', '1,2 s', '2,4s']);
    const units = { percent: ' %', gibibytes: 'Gio', milliseconds: 'мс', seconds: 'с', minutes: 'мин', hours: 'ч' };
    expect([formatPercent(0.873, de, units), formatBytes(1_610_612_736, de, units), formatMilliseconds(12, de, units)]).toEqual([
      '87,3 %',
      '1,5 Gio',
      '12 мс',
    ]);
    expect([formatDurationMs(199_000, de, units), formatDurationMs(59_520_000, de, units)]).toEqual(['3мин 19с', '16ч 32мин']);
  });

  it('a number format gives the least places asked for, past its own most', () => {
    const number = numbersIn('en-US');
    expect([number(1.5, { min: 4 }), number(1.5, { min: 2, max: 1 }), number(1.23456), number(1234.5, { max: 0 })]).toEqual([
      '1.5000',
      '1.50',
      '1.235',
      '1,235',
    ]);
  });

  it('absent input is absent, never a zero', () => {
    for (const f of [formatCount, formatPercent, formatBytes, formatMilliseconds, formatMicroseconds, formatDurationMs]) {
      expect(f(null)).toBeNull();
      expect(f(undefined)).toBeNull();
      expect(f(Number.NaN)).toBeNull();
    }
  });
});

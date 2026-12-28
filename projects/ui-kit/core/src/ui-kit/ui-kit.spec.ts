import { EnvironmentInjector, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { injectWords, provideUiKit, uiKitDefaults, type NasUiKitOptions } from './ui-kit';

/** WORDS: a part says its own; the host's are said in their place, word by word, and an area's over the host's. */
describe("a part's words", () => {
  const OWN = { retry: 'Retry', close: 'Close' };
  const said = (...given: NasUiKitOptions[]) => {
    const at = given.reduce<EnvironmentInjector>(
      (parent, options) => createEnvironmentInjector(provideUiKit(options), parent),
      TestBed.inject(EnvironmentInjector),
    );
    return runInInjectionContext(at, () => injectWords('alert', OWN));
  };

  it('are its own until a host gives one', () => {
    expect(said()).toEqual(OWN);
    expect(said({ words: { dialog: { close: 'Shut' } } })).toEqual(OWN);
    expect(said({ words: { alert: { retry: 'Again' } } })).toEqual({ retry: 'Again', close: 'Close' });
  });

  it("are the area's, then the host's, then its own", () => {
    expect(said({ words: { alert: { retry: 'Again', close: 'Shut' } } }, { words: { alert: { retry: 'Once more' } } })).toEqual({
      retry: 'Once more',
      close: 'Shut',
    });
  });
});

/** THE DEFAULT FORMATS: a day in the configured time zone, its year named when it is not this one, and a number's places. */
describe("uiKitDefaults' formats", () => {
  afterEach(() => vi.useRealTimers());
  const at = (now: string) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(now));
  };

  it('a day with no time is that day, and its year is named when it is not this one, whatever the time zone', () => {
    at('2026-06-01T12:00:00Z');
    for (const zone of [undefined, 'UTC', '-0500', '+0900']) {
      const { day } = uiKitDefaults('en-US', zone).formats;
      expect([day('2026-01-01'), day('2027-01-01'), day('2025-12-31')], String(zone)).toEqual(['Jan 1', 'Jan 1, 2027', 'Dec 31, 2025']);
    }
  });

  it('a time written with no zone reads as it is written, whatever the time zone; one with a zone is read in it', () => {
    at('2026-06-01T12:00:00Z');
    for (const zone of [undefined, 'UTC', '-0500', '+1400']) {
      const { dateTime, day } = uiKitDefaults('en-US', zone).formats;
      const said = ['2026-04-02T10:00', '2026-04-02T23:30:15'].map((time) => dateTime(time).replace(/\s/g, ' '));
      expect(said, String(zone)).toEqual(['4/2/26, 10:00 AM', '4/2/26, 11:30 PM']);
      expect(day('2026-12-31T23:30'), String(zone)).toBe('Dec 31');
    }
    expect(uiKitDefaults('en-US', '+1400').formats.dateTime('2026-04-02T10:00:00Z')).toMatch(/^4\/3\/26, 12:00\sAM$/);
  });

  it("a moment's year is read in the configured time zone, as its day is", () => {
    at('2026-06-01T12:00:00Z');
    const evening = '2026-12-31T20:00:00Z';
    expect(uiKitDefaults('en-US', '+0900').formats.day(evening), 'already the new year there').toBe('Jan 1, 2027');
    expect(uiKitDefaults('en-US', 'UTC').formats.day(evening)).toBe('Dec 31');
  });

  it('this year is the one it is now in the configured time zone', () => {
    at('2026-12-31T20:00:00Z');
    expect(uiKitDefaults('en-US', '+0900').formats.day('2027-01-05T00:00:00Z')).toBe('Jan 5');
    expect(uiKitDefaults('en-US', 'UTC').formats.day('2027-01-05T00:00:00Z')).toBe('Jan 5, 2027');
  });

  it('a number takes the least places asked for, past the format own most', () => {
    const { number, money } = uiKitDefaults('en-US').formats;
    expect(number(1.5, { min: 4 })).toBe('1.5000');
    expect(money(1234.5, 2)).toBe('1,234.50');
  });
});

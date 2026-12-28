import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { tearDownFakeClock } from '../../test-support/leave-fake-clock';
import { NAS_FLASH_MS, NasRowExpansion, NasRowFlash, NasRowTabs, markChanged } from './record-grid';

/**
 * The record grid's pieces: several rows open at once, each with its own
 * tab; a changed row flashes a second.
 */
describe('record grid', () => {
  it('several rows open at once, by id — a number and its string are one row', () => {
    const rows = new NasRowExpansion();

    expect(rows.toggle(7)).toBe(true);
    expect(rows.toggle('user-1')).toBe(true);
    expect(rows.has('7')).toBe(true);
    expect(rows.has('user-1')).toBe(true);
    expect(rows.toggle('7'), 'the second toggle closes it').toBe(false);
    expect(rows.has(7)).toBe(false);
    rows.show(9);
    rows.show(9);
    expect([...rows.open()]).toEqual(['user-1', '9']);
  });

  it('a flash lasts about a second, and a second flash restarts it', async () => {
    vi.useFakeTimers();
    try {
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
      const flash = TestBed.runInInjectionContext(() => new NasRowFlash());

      flash.flash('a');
      expect(flash.has('a')).toBe(true);
      vi.advanceTimersByTime(NAS_FLASH_MS - 100);
      flash.flash('a');
      vi.advanceTimersByTime(NAS_FLASH_MS - 100);
      expect(flash.has('a'), 'restarted').toBe(true);
      vi.advanceTimersByTime(100);
      expect(flash.has('a')).toBe(false);
      expect(NAS_FLASH_MS).toBe(1000);
    } finally {
      await tearDownFakeClock();
    }
  });

  it('each row keeps its own detail tab; a row nobody switched shows the first', () => {
    const tabs = new NasRowTabs();

    expect(tabs.of('api-1')).toBeNull();
    tabs.set('api-1', 'roles');
    tabs.set(2, 'details');
    tabs.set('api-1', null);
    expect(tabs.of('api-1'), 'a null switch changes nothing').toBe('roles');
    expect(tabs.of('2')).toBe('details');
    expect(tabs.of('api-3')).toBeNull();
  });

  it('a mark counts, so the same row changing twice still reads as a change', () => {
    const first = markChanged(null, 7);
    const second = markChanged(first, 7);
    expect(first).toEqual({ id: '7', seq: 1 });
    expect(second).toEqual({ id: '7', seq: 2 });
  });
});

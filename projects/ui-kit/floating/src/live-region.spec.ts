import { TestBed } from '@angular/core/testing';
import { NasLiveRegion } from './live-region';

describe('nas-live-region', () => {
  it('holds two empty regions, polite and assertive, on the page before anything is said', () => {
    const fixture = TestBed.createComponent(NasLiveRegion);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const polite = el.querySelector('[data-part="live-polite"]')!;
    const assertive = el.querySelector('[data-part="live-assertive"]')!;
    expect([polite.getAttribute('role'), polite.getAttribute('aria-live'), polite.textContent]).toEqual(['status', 'polite', '']);
    expect([assertive.getAttribute('role'), assertive.getAttribute('aria-live'), assertive.textContent]).toEqual([
      'alert',
      'assertive',
      '',
    ]);
    expect(el.getAttribute('data-part')).toBe('live-region');
  });
});

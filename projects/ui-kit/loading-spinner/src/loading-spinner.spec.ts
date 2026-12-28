import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import { tearDownFakeClock } from '../../test-support/leave-fake-clock';
import { NasLoadingSpinner } from './loading-spinner';

/** A page waiting for its data, a margin written at the use. */
@Component({
  imports: [NasLoadingSpinner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-loading-spinner class="mt-2" [loading]="loading()" />
    <p>below</p>`,
})
class WaitingHost {
  readonly loading = signal(true);
}

/**
 * THE SPINNER: a block; not loading, it draws nothing and has no box, its use's margin with it. Its status is on the page before its
 * word arrives, since a status says only what changes in it, and is never busy, which would hold its word back.
 */
describe('nas-loading-spinner', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  const render = async () => {
    const fixture = TestBed.createComponent(WaitingHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    /** Draws what a timer or an effect changed, with no wait: a faked clock runs only when a test says so. */
    const draw = () => {
      fixture.detectChanges();
      fixture.detectChanges();
    };
    return { el, draw, host: fixture.componentInstance, spinner: el.querySelector('nas-loading-spinner') as HTMLElement, settle };
  };

  it('loading: a block holding the spinner; done: no box, only the empty status', async () => {
    const { host, spinner, settle } = await render();
    const box = () => ['block', 'contents'].filter((name) => spinner.classList.contains(name));
    expect([box(), !!spinner.querySelector('.loading-spinner')]).toEqual([['block'], true]);
    host.loading.set(false);
    await settle();
    expect([box(), !!spinner.querySelector('.loading-spinner')]).toEqual([['contents'], false]);
    expect([...spinner.children].map((child) => [child.getAttribute('role'), child.className, child.textContent])).toEqual([
      ['status', 'sr-only', ''],
    ]);
  });

  it('its status is on the page, empty and not busy, before its word arrives; the word goes as the loading ends', async () => {
    vi.useFakeTimers();
    try {
      const { host, spinner, draw } = await render();
      const status = spinner.querySelector('[role="status"]')!;
      expect([status.textContent, status.hasAttribute('aria-busy'), !!status.closest('[aria-busy], [hidden]')]).toEqual(['', false, false]);
      vi.advanceTimersByTime(100);
      draw();
      expect(status.textContent).toBe('Loading');
      host.loading.set(false);
      draw();
      expect(status.textContent).toBe('');
      host.loading.set(true);
      draw();
      expect(spinner.querySelector('[role="status"]'), 'the same status, so its next word is heard too').toBe(status);
      vi.advanceTimersByTime(100);
      draw();
      expect(status.textContent).toBe('Loading');
    } finally {
      await tearDownFakeClock();
    }
  });

  it('a wait shorter than a moment is never said', async () => {
    vi.useFakeTimers();
    try {
      const { host, spinner, draw } = await render();
      vi.advanceTimersByTime(60);
      host.loading.set(false);
      draw();
      vi.advanceTimersByTime(500);
      draw();
      expect(spinner.querySelector('[role="status"]')?.textContent).toBe('');
    } finally {
      await tearDownFakeClock();
    }
  });

  it('renders as its golden: loading, its host and its margin', async () => {
    const { el } = await render();
    expectGolden(goldenPath('ui', 'loading-spinner--host.html'), serializeForGolden(el));
  });
});

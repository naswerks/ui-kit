import { TestBed } from '@angular/core/testing';
import { leaveFakeClock, tearDownFakeClock } from './leave-fake-clock';

/**
 * A fake clock left with a frame pending stops every later frame in the page. Each case leaves one pending the way a spec does,
 * goes back to real time, and asks for a frame.
 */
describe('leaving a fake clock', () => {
  /** Whether a frame asked for now runs, within ten frames of real time. */
  const frameRuns = () =>
    new Promise<boolean>((resolve) => {
      const stop = setTimeout(() => resolve(false), 170);
      document.defaultView!.requestAnimationFrame(() => {
        clearTimeout(stop);
        resolve(true);
      });
    });

  it('a frame asked for under the fake clock runs before it ends, and later frames run', async () => {
    vi.useFakeTimers();
    let ran = false;
    document.defaultView!.requestAnimationFrame(() => (ran = true));
    await leaveFakeClock();
    expect(ran, 'the frame asked for under the fake clock').toBe(true);
    expect(vi.isFakeTimers()).toBe(false);
    expect(await frameRuns(), 'a frame asked for after it').toBe(true);
  });

  it('a focused element taken away under the fake clock leaves the frames running', async () => {
    vi.useFakeTimers();
    const button = document.body.appendChild(document.createElement('button'));
    button.focus();
    button.remove();
    await tearDownFakeClock();
    expect(await frameRuns()).toBe(true);
  });

  it('with no fake clock in force it changes nothing', async () => {
    await leaveFakeClock();
    expect(TestBed.inject).toBeDefined();
    expect(await frameRuns()).toBe(true);
  });
});

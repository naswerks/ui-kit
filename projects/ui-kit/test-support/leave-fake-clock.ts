import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

/** One jsdom animation frame (jsdom runs them every 1000/60 ms), with room. */
const ONE_FRAME_MS = 20;

/**
 * **Back to real timers with NO animation frame pending on the fake clock.** jsdom drives `requestAnimationFrame`, and the
 * focus it moves when a focused element leaves the page, from one `setInterval`, created on whichever clock is in force when
 * the first of them is asked for. Under a fake clock that interval is fake, and `vi.useRealTimers()` drops it with the work
 * still pending: jsdom never starts another, and because the unit-test builder runs vitest with `isolate: false`, no
 * animation frame runs again in that worker, in any later file (a follow-to-bottom never scrolls). So one frame runs on the
 * fake clock first, and everything already asked for runs in it.
 *
 * For a test that leaves the fake clock while its view is still alive. A frame requested after this is on the real clock.
 */
export async function leaveFakeClock(): Promise<void> {
  if (!vi.isFakeTimers()) return;
  if (vi.getTimerCount() > 0) await vi.advanceTimersByTimeAsync(ONE_FRAME_MS);
  vi.useRealTimers();
}

/**
 * The `afterEach` of a fake-clock spec: destroy the views first (a part's own timers stop, so its timer
 * requests no further frame), then {@link leaveFakeClock}.
 */
export async function tearDownFakeClock(): Promise<void> {
  TestBed.resetTestingModule();
  await leaveFakeClock();
}

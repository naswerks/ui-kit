import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NAS_FOLLOW_SLACK_PX, NasFollowBottom } from './follow-bottom';

@Component({
  imports: [NasFollowBottom],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ol nasFollowBottom #follow="nasFollowBottom" [nasFollowBottomScrolled]="scrolled" data-testid="list">
    <li>a</li>
  </ol>`,
})
class HostComponent {
  readonly follow = viewChild.required(NasFollowBottom);
  readonly seen: number[] = [];
  readonly scrolled = (el: HTMLElement) => this.seen.push(el.scrollTop);
}

/** follow-the-bottom — at the bottom the list follows; scrolled up, the reader stays put and what arrives is counted. */
describe('NasFollowBottom (the utilities)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  /** The frames asked for, run when a test says so: a real one may come late, or before the test looks. */
  const frames: FrameRequestCallback[] = [];
  beforeEach(() => {
    frames.length = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((frame) => frames.push(frame));
  });
  afterEach(() => vi.restoreAllMocks());

  /** What a follow waits for: the next render, then the next frame. */
  async function renderedAndFramed(fixture: { whenStable(): Promise<unknown> }): Promise<void> {
    await fixture.whenStable();
    for (const frame of frames.splice(0)) frame(0);
  }

  /** The test DOM computes no layout: the list is 1000 tall, the reader sees 200, and has scrolled to `top`. */
  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const list = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid="list"]')!;
    const metrics = { top: 800, height: 1000 };
    Object.defineProperty(list, 'scrollHeight', { configurable: true, get: () => metrics.height });
    Object.defineProperty(list, 'clientHeight', { configurable: true, get: () => 200 });
    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      get: () => metrics.top,
      set: (v: number) => {
        metrics.top = v;
      },
    });
    const scrollTo = (top: number) => {
      metrics.top = top;
      list.dispatchEvent(new Event('scroll'));
    };
    return { fixture, host: fixture.componentInstance, follow: fixture.componentInstance.follow(), list, metrics, scrollTo };
  }

  it("within the slack of the bottom the reader follows; past it they have left, and their scroll is the host's too", () => {
    const { follow, scrollTo, host } = render();
    expect(NAS_FOLLOW_SLACK_PX).toBe(48);
    scrollTo(800 - (NAS_FOLLOW_SLACK_PX - 1));
    expect(follow.atBottom()).toBe(true);
    scrollTo(800 - NAS_FOLLOW_SLACK_PX);
    expect(follow.atBottom(), '48 px off the bottom is off it').toBe(false);
    expect(host.seen, "the host's work rode each scroll").toEqual([753, 752]);
  });

  it('a list that grows never turns following off: the scroll that follows moved nothing up, whoever moved it', () => {
    const { follow, scrollTo, metrics } = render();
    scrollTo(800);
    metrics.height = 1400; // the newest row grew by more than the slack
    scrollTo(800);
    expect(follow.atBottom(), 'the end moved away; the reader did not').toBe(true);
    scrollTo(840); // a row above grew too, and the browser moved the scroll down to hold the rows in place
    expect(follow.atBottom()).toBe(true);
    scrollTo(700);
    expect(follow.atBottom(), 'the reader scrolled up').toBe(false);
  });

  it('scrolled up a little at a time, the reader has left once past the slack', () => {
    const { follow, scrollTo } = render();
    const seen = [800, 780, 760, 740].map((top) => {
      scrollTo(top);
      return follow.atBottom();
    });
    expect(seen).toEqual([true, true, true, false]);
  });

  it('a reader who left is back only at the bottom: a scroll down short of it, or a list that shrinks short of it, is not', () => {
    const { follow, scrollTo, metrics } = render();
    scrollTo(300);
    scrollTo(600);
    metrics.height = 900;
    scrollTo(590);
    expect(follow.atBottom()).toBe(false);
    scrollTo(700);
    expect(follow.atBottom()).toBe(true);
  });

  it('follow() measures a reader who had left: a list replaced by a short one, with no scroll to say so', () => {
    const { follow, scrollTo, metrics } = render();
    scrollTo(0);
    expect(follow.atBottom()).toBe(false);
    metrics.height = 200;
    follow.follow();
    expect(follow.atBottom()).toBe(true);
  });

  it('scrolled up, what arrives is counted and the reader is not moved; back at the bottom, the count clears', () => {
    const { follow, scrollTo, metrics } = render();
    scrollTo(100);
    follow.arrived(2);
    follow.follow();
    follow.arrived(1);
    expect(follow.newCount()).toBe(3);
    expect(metrics.top, 'a reader who scrolled up was moved').toBe(100);
    scrollTo(800);
    expect(follow.newCount()).toBe(0);
  });

  it('at the bottom, a grown list is followed once it paints, and nothing is counted', async () => {
    const { fixture, follow, metrics } = render();
    follow.arrived(4);
    metrics.height = 1400;
    follow.follow();
    await renderedAndFramed(fixture);
    expect(follow.newCount()).toBe(0);
    expect(metrics.top, 'the reader at the bottom was not kept there').toBe(1400);
  });

  it('a reader who scrolls up between the follow and its frame is left where they scrolled', async () => {
    const { fixture, follow, scrollTo, metrics } = render();
    metrics.height = 1400;
    follow.follow();
    // Inside the render and the frame the follow waits for: the reader scrolls up, past the slack.
    scrollTo(300);
    await renderedAndFramed(fixture);
    expect(follow.atBottom(), 'the subject is real: the reader left the bottom').toBe(false);
    expect(metrics.top, 'the frame pulled a reader who had scrolled up back to the bottom').toBe(300);
  });

  it('jump() is the way back: to the bottom now, following, nothing counted', () => {
    const { follow, scrollTo, metrics } = render();
    scrollTo(0);
    follow.arrived(5);
    follow.jump();
    expect([follow.atBottom(), follow.newCount(), metrics.top]).toEqual([true, 0, 1000]);
  });

  /**
   * a row can grow where it stands, with no row added (History's newest row, re-worded when its act is read), after the
   * frame that followed it. The list then stood one row above its newest. A browser reports a row's new size to a
   * `ResizeObserver` after layout; jsdom has none, so a stand-in records what is watched and calls back as a browser would.
   */
  describe('a row that grows where it stands', () => {
    let restore: () => void = () => undefined;
    afterEach(() => restore());

    it('at the bottom, a row that grows with no row added keeps the reader at the newest row', async () => {
      restore = withResizeObserver(StandInResizeObserver);
      const { list, metrics } = render();
      await Promise.resolve(); // the rows the template drew are reported as they are added
      const row = list.querySelector('li')!;
      metrics.height = 1074;
      StandInResizeObserver.resized(row);
      expect(metrics.top, 'the reader at the bottom was left above the newest row').toBe(1074);
    });

    it('a reader who scrolled up is not moved when a row grows', async () => {
      restore = withResizeObserver(StandInResizeObserver);
      const { list, metrics, scrollTo } = render();
      await Promise.resolve();
      expect(StandInResizeObserver.watching(list.querySelector('li')!), 'the subject is real: the row is watched').toBe(true);
      scrollTo(300);
      metrics.height = 1074;
      StandInResizeObserver.resized(list.querySelector('li')!);
      expect(metrics.top, 'a row growing pulled a reader who had scrolled up').toBe(300);
    });

    it('a row added later is watched too, and one taken away is let go', async () => {
      restore = withResizeObserver(StandInResizeObserver);
      const { list, metrics } = render();
      const later = list.ownerDocument.createElement('li');
      list.appendChild(later);
      await Promise.resolve();
      metrics.height = 1200;
      StandInResizeObserver.resized(later);
      expect(metrics.top, 'a row added after the first render was not watched').toBe(1200);
      later.remove();
      await Promise.resolve();
      expect(StandInResizeObserver.watching(later), 'a row taken away is still watched').toBe(false);
    });

    it('a list replaced by a short one, the reader at its very top: the bottom is where they are, and they follow again', async () => {
      restore = withResizeObserver(StandInResizeObserver);
      const { follow, list, metrics, scrollTo } = render();
      await Promise.resolve();
      scrollTo(0);
      follow.arrived(3);
      expect([follow.atBottom(), follow.newCount()], 'the subject is real: they had left the bottom').toEqual([false, 3]);
      // Every row leaves and a few come, which all fit: the browser has nothing to scroll and says nothing.
      metrics.height = 200;
      list.replaceChildren(list.ownerDocument.createElement('li'));
      await Promise.resolve();
      expect([follow.atBottom(), follow.newCount()]).toEqual([true, 0]);
    });

    it('a log that drops its oldest rows as others arrive: the scroll moves up with the rows that left, and the reader has not', async () => {
      restore = withResizeObserver(StandInResizeObserver);
      const { follow, list, scrollTo } = render();
      await Promise.resolve();
      scrollTo(800);
      list.querySelector('li')!.remove();
      list.append(list.ownerDocument.createElement('li'));
      await Promise.resolve();
      scrollTo(640); // the height is the same: as much came as left
      expect(follow.atBottom()).toBe(true);
    });

    it('rows that shrink in place until the list fits bring the bottom to the reader too', async () => {
      restore = withResizeObserver(StandInResizeObserver);
      const { follow, list, metrics, scrollTo } = render();
      await Promise.resolve();
      scrollTo(0);
      metrics.height = 200;
      StandInResizeObserver.resized(list.querySelector('li')!);
      expect(follow.atBottom()).toBe(true);
    });

    it('both observers go with the element: destroyed, no row is watched and an added row is not taken up', async () => {
      restore = withResizeObserver(StandInResizeObserver);
      const { fixture, list } = render();
      await Promise.resolve();
      const row = list.querySelector('li')!;
      expect(StandInResizeObserver.watching(row), 'the subject is real: the row is watched').toBe(true);
      fixture.destroy();
      expect(StandInResizeObserver.watching(row), 'the size observer outlived its element').toBe(false);
      const after = list.ownerDocument.createElement('li');
      list.appendChild(after);
      await Promise.resolve();
      expect(StandInResizeObserver.watching(after), 'the row observer outlived its element: it took up a row added after').toBe(false);
    });
  });

  it('its listener is native and passive, and it goes with its element', () => {
    const added: { type: string; passive: boolean | undefined }[] = [];
    const real = EventTarget.prototype.addEventListener;
    const spy = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) {
      if (type === 'scroll') added.push({ type, passive: typeof options === 'object' ? options.passive : undefined });
      return real.call(this, type, listener, options);
    };
    EventTarget.prototype.addEventListener = spy;
    try {
      const { fixture } = render();
      expect(added, 'one scroll listener, passive').toEqual([{ type: 'scroll', passive: true }]);
      fixture.destroy();
    } finally {
      EventTarget.prototype.addEventListener = real;
    }
  });
});

/** jsdom has no `ResizeObserver`: a stand-in that records what it watches, and calls back when told a box changed. */
class StandInResizeObserver {
  private static readonly live = new Set<StandInResizeObserver>();
  private readonly watched = new Set<Element>();
  constructor(private readonly callback: ResizeObserverCallback) {
    StandInResizeObserver.live.add(this);
  }
  /** As a browser's: observing again after `disconnect()` resumes, so a row observer that outlived its element shows. */
  observe(target: Element): void {
    StandInResizeObserver.live.add(this);
    this.watched.add(target);
  }
  unobserve(target: Element): void {
    this.watched.delete(target);
  }
  disconnect(): void {
    this.watched.clear();
    StandInResizeObserver.live.delete(this);
  }
  /** As a browser does after layout: every observer watching `target` is called back with it. */
  static resized(target: Element): void {
    for (const observer of StandInResizeObserver.live) {
      if (observer.watched.has(target)) observer.callback([{ target } as ResizeObserverEntry], observer as unknown as ResizeObserver);
    }
  }
  static watching(target: Element): boolean {
    return [...StandInResizeObserver.live].some((observer) => observer.watched.has(target));
  }
}

/** Puts `observer` on `window` as `ResizeObserver`, and returns what puts the window back. */
function withResizeObserver(observer: unknown): () => void {
  const own = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
  Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: observer });
  return () => {
    if (own) Object.defineProperty(window, 'ResizeObserver', own);
    else delete (window as { ResizeObserver?: unknown }).ResizeObserver;
  };
}

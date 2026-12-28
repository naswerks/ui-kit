import { TestBed } from '@angular/core/testing';
import { Component, DOCUMENT, provideZonelessChangeDetection, ChangeDetectionStrategy } from '@angular/core';
import { fakeScreen, NAS_DESKTOP, NAS_PHONE, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import { NAS_COARSE_POINTER_QUERY, NAS_MIN_WIDTH_QUERIES, injectCoarsePointer, injectMinWidth } from './screen';

/**
 * a width or the pointer as a signal that FOLLOWS the browser — a rotation or a resize past `md` moves
 * it — releases its listener with its view, and reads a desktop where there is no window (a prerendered page). The
 * controls: a fake `matchMedia` whose change flips the signal (a signal read once and never again stays where it started);
 * the listener count back to zero after destroy (a listener never removed keeps the count up); no `defaultView` → the
 * server values.
 */
@Component({ selector: 'app-media-host', changeDetection: ChangeDetectionStrategy.Eager, template: '' })
class MediaHostComponent {
  readonly md = injectMinWidth('md');
  readonly xl = injectMinWidth('xl');
  readonly coarse = injectCoarsePointer();
}

describe('injectMinWidth · injectCoarsePointer', () => {
  let screen: NasFakeScreen;
  beforeEach(() => TestBed.resetTestingModule());
  afterEach(() => screen?.restore());

  const render = () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    return TestBed.createComponent(MediaHostComponent);
  };

  it('reads the screen it is given: a 390 phone is under md and coarse; a 1440 desktop is at xl and fine', () => {
    screen = fakeScreen(NAS_PHONE);
    const phone = render().componentInstance;
    expect([phone.md(), phone.xl(), phone.coarse()]).toEqual([false, false, true]);
    TestBed.resetTestingModule();
    screen.restore();
    screen = fakeScreen(NAS_DESKTOP);
    const desktop = render().componentInstance;
    expect([desktop.md(), desktop.xl(), desktop.coarse()]).toEqual([true, true, false]);
  });

  it("the tiers turn over at Tailwind's rems: 767 is a phone, 768 is md, 1279 is not xl, 1280 is", () => {
    screen = fakeScreen({ width: 767, coarse: false });
    const host = render().componentInstance;
    expect(host.md()).toBe(false);
    screen.set({ width: 768 });
    expect(host.md()).toBe(true);
    screen.set({ width: 1279 });
    expect(host.xl()).toBe(false);
    screen.set({ width: 1280 });
    expect(host.xl()).toBe(true);
  });

  it('follows the browser: a rotation past md and a pointer change flip the signals (the control: a fake whose change fires)', () => {
    screen = fakeScreen(NAS_PHONE);
    const host = render().componentInstance;
    expect(host.md()).toBe(false);
    screen.set({ width: 844 }); // the phone turned on its side reaches md
    expect(host.md()).toBe(true);
    screen.set({ width: 390 });
    expect(host.md()).toBe(false);
    screen.set({ coarse: false });
    expect(host.coarse()).toBe(false);
  });

  it('lets go of the browser with its view: every listener removed on destroy', () => {
    screen = fakeScreen(NAS_PHONE);
    const fixture = render();
    expect(screen.listeners(NAS_MIN_WIDTH_QUERIES.md), 'the subject is real: it listens').toBe(1);
    expect(screen.listeners(NAS_COARSE_POINTER_QUERY)).toBe(1);
    fixture.destroy();
    expect(screen.listeners(NAS_MIN_WIDTH_QUERIES.md)).toBe(0);
    expect(screen.listeners(NAS_MIN_WIDTH_QUERIES.xl)).toBe(0);
    expect(screen.listeners(NAS_COARSE_POINTER_QUERY)).toBe(0);
  });

  it('with no window (a prerendered page) it is a desktop: md and xl true, the pointer fine', () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: DOCUMENT, useValue: { defaultView: null } as unknown as Document }],
    });
    const host = TestBed.runInInjectionContext(() => ({
      md: injectMinWidth('md'),
      xl: injectMinWidth('xl'),
      coarse: injectCoarsePointer(),
    }));
    expect([host.md(), host.xl(), host.coarse()]).toEqual([true, true, false]);
  });

  it("a fake laid over a fake restores the window's own matchMedia (a phone left on window answers every later file)", () => {
    const own = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    const first = fakeScreen(NAS_PHONE);
    const second = fakeScreen(NAS_DESKTOP);
    second.restore();
    expect(Object.getOwnPropertyDescriptor(window, 'matchMedia'), 'the window as it was before either fake').toEqual(own);
    first.restore();
    expect(Object.getOwnPropertyDescriptor(window, 'matchMedia')).toEqual(own);
    screen = second;
  });

  it('with a window that has no matchMedia (jsdom alone) it reads the same server values', () => {
    const host = (render(), TestBed.runInInjectionContext(() => ({ md: injectMinWidth('md'), coarse: injectCoarsePointer() })));
    expect([host.md(), host.coarse()]).toEqual([true, false]);
  });
});

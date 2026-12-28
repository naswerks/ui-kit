import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NasTabEnd, NasTabs, type NasTab } from './tabs';
import { NasTabPanel } from './tab-panel';

/**
 * A page's tab row is in the address, so Back takes a person to the tab they came from. Every move to another tab is a history entry,
 * Back steps back through them, the first tab is no param, and a row with no `queryParam` (an expand's) never writes the address.
 */

const TABS: NasTab[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'items', label: 'Items', count: 5 },
  { id: 'entities', label: 'Entities', count: 429 },
];

@Component({
  imports: [NasTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-tabs queryParam="tab" [aliases]="aliases" [tabs]="tabs" [(active)]="tab" />
    <p data-testid="open">{{ tab() }}</p>`,
})
class PageWithTabs {
  readonly tabs = TABS;
  readonly aliases = { runs: 'entities' };
  readonly tab = signal<string | null>('overview');
}

@Component({
  imports: [NasTabs],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-tabs [tabs]="tabs" [(active)]="tab" />`,
})
class ExpandWithTabs {
  readonly tabs = TABS;
  readonly tab = signal<string | null>('overview');
}

describe('nas-tabs — a page-level row lives in the address', () => {
  let router: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideLocationMocks(),
        provideRouter([
          { path: 'page', component: PageWithTabs },
          { path: 'expand', component: ExpandWithTabs },
          { path: 'before', component: ExpandWithTabs },
        ]),
      ],
    });
    router = await RouterTestingHarness.create();
    // The app's bootstrap starts the router's location listener (a popstate — Back — moves the router); a router does not.
    TestBed.inject(Router).initialNavigation();
  });

  const url = () => TestBed.inject(Router).url;
  const press = async (id: string) => {
    (router.routeNativeElement!.querySelector(`[data-tab="${id}"]`) as HTMLButtonElement).click();
    await settle();
  };
  /** A popstate is handled by the router on a later turn: let it run, then let the page settle. */
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((r) => setTimeout(r, 0));
      await router.fixture.whenStable();
    }
  };
  const back = async () => {
    TestBed.inject(Location).back();
    await settle();
  };
  const open = () => router.routeNativeElement!.querySelector('[aria-selected="true"]')?.getAttribute('data-tab');

  it('opens the tab the address names, and the first tab with none', async () => {
    await router.navigateByUrl('/page?tab=items');
    await router.fixture.whenStable();
    expect(open()).toBe('items');
    await router.navigateByUrl('/page');
    await router.fixture.whenStable();
    expect(open()).toBe('overview');
  });

  it('a press is a history entry, and Back steps back through the tabs, then leaves the page', async () => {
    await router.navigateByUrl('/before');
    await router.navigateByUrl('/page');
    await router.fixture.whenStable();
    await press('items');
    expect(url()).toBe('/page?tab=items');
    await press('entities');
    expect(url()).toBe('/page?tab=entities');
    await back();
    expect(url()).toBe('/page?tab=items');
    expect(open()).toBe('items');
    await back();
    expect(url()).toBe('/page');
    expect(open()).toBe('overview');
    await back();
    expect(url()).toBe('/before');
  });

  it('the page opening a tab itself (a tile, a link) is a history entry too', async () => {
    await router.navigateByUrl('/page');
    await router.fixture.whenStable();
    (router.routeDebugElement!.componentInstance as PageWithTabs).tab.set('entities');
    await settle();
    expect(url()).toBe('/page?tab=entities');
    await back();
    expect(open()).toBe('overview');
  });

  it('an old id the address still carries opens its new tab, rewritten in place', async () => {
    await router.navigateByUrl('/page?tab=runs');
    await router.fixture.whenStable();
    expect(open()).toBe('entities');
    expect(url()).toBe('/page?tab=entities');
  });

  it('a row with no queryParam (an expand’s tabs) never writes the address', async () => {
    await router.navigateByUrl('/expand');
    await router.fixture.whenStable();
    await press('items');
    expect(open()).toBe('items');
    expect(url()).toBe('/expand');
  });

  it('a count on a tab that is not open is in the second color; a tone keeps its state color', async () => {
    await router.navigateByUrl('/page');
    await router.fixture.whenStable();
    const badge = router.routeNativeElement!.querySelector('[data-tab="items"] .badge') as HTMLElement;
    expect(badge.className).toContain('badge-secondary');
    expect(badge.className).not.toContain('badge-ghost');
  });
});

/** A row and the one panel the page shows its open tab in, tied by `[nasTabPanel]`. */
@Component({
  imports: [NasTabs, NasTabPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-tabs #row label="Record sections" [tabs]="shown()" [(active)]="tab" />
    <div data-testid="panel" [nasTabPanel]="row">{{ tab() }}</div>
    <button type="button" data-testid="after">after</button>`,
})
class RowWithPanel {
  readonly shown = signal(TABS);
  readonly tab = signal<string | null>('items');
}

/**
 * THE TAB PATTERN (WAI-ARIA): one tab stop, the open tab; Left and Right move focus along the row
 * and wrap, Home and End go to its ends; focus moving opens nothing (manual activation: a panel here may load its data), Enter,
 * Space or a click opens it. Each tab `aria-controls` the panel, the panel is a `tabpanel` labeled by the open tab.
 */
describe('nas-tabs — the tab pattern', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  const render = async () => {
    const fixture = TestBed.createComponent(RowWithPanel);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const tabs = () => [...el.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const key = async (name: string) => {
      (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
      await settle();
    };
    return {
      fixture,
      el,
      tabs,
      settle,
      key,
      host: fixture.componentInstance,
      panel: el.querySelector('[data-testid="panel"]') as HTMLElement,
    };
  };

  it('one tab stop: the open tab is 0, every other tab -1', async () => {
    const { tabs, fixture } = await render();
    expect(tabs().map((t) => t.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
    expect(tabs().map((t) => t.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    fixture.nativeElement.remove();
  });

  it('Right and Left move focus and wrap; Home and End go to the ends; moving opens nothing', async () => {
    const { tabs, key, host, fixture } = await render();
    tabs()[1].focus();
    const at = () => tabs().indexOf(document.activeElement as HTMLButtonElement);
    await key('ArrowRight');
    expect(at()).toBe(2);
    await key('ArrowRight');
    expect(at(), 'Right on the last wraps to the first').toBe(0);
    await key('ArrowLeft');
    expect(at(), 'Left on the first wraps to the last').toBe(2);
    await key('Home');
    expect(at()).toBe(0);
    await key('End');
    expect(at()).toBe(2);
    expect(host.tab(), 'manual activation: focus moved, the open tab did not').toBe('items');
    fixture.nativeElement.remove();
  });

  it("Enter, Space or a click opens the focused tab (a button's own press), and the tab stop follows it", async () => {
    const { tabs, settle, host, fixture } = await render();
    tabs()[2].focus();
    tabs()[2].click();
    await settle();
    expect(host.tab()).toBe('entities');
    expect(tabs().map((t) => t.getAttribute('tabindex'))).toEqual(['-1', '-1', '0']);
    fixture.nativeElement.remove();
  });

  it('each tab controls the panel; the panel is a tabpanel labeled by the open tab, and follows it', async () => {
    const { tabs, panel, settle, host, fixture } = await render();
    expect(panel.getAttribute('role')).toBe('tabpanel');
    expect(panel.id).toBeTruthy();
    expect(
      tabs().every((t) => t.getAttribute('aria-controls') === panel.id),
      'every tab controls the one panel',
    ).toBe(true);
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs()[1].id);
    host.tab.set('overview');
    await settle();
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs()[0].id);
    fixture.nativeElement.remove();
  });

  it('an id no tab has opens the first tab, which labels the panel; a tab of that id that arrives later opens', async () => {
    const { tabs, panel, settle, host, fixture } = await render();
    host.tab.set('gone');
    await settle();
    expect(tabs().map((t) => [t.getAttribute('aria-selected'), t.getAttribute('tabindex')])).toEqual([
      ['true', '0'],
      ['false', '-1'],
      ['false', '-1'],
    ]);
    expect(panel.getAttribute('aria-labelledby')).toBe(tabs()[0].id);
    expect(host.tab(), "the page's own value is left to the page").toBe('gone');
    host.shown.set([...TABS, { id: 'gone', label: 'Back again' }]);
    await settle();
    expect(tabs().at(-1)?.getAttribute('aria-selected')).toBe('true');
    fixture.nativeElement.remove();
  });

  it('CONTROL — a row with no panel marked controls nothing', async () => {
    const fixture = TestBed.createComponent(ExpandWithTabs);
    fixture.detectChanges();
    await fixture.whenStable();
    const tabs = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[role="tab"]')];
    expect(tabs.length).toBe(3);
    expect(tabs.some((t) => t.hasAttribute('aria-controls'))).toBe(false);
  });

  it('a border row has no margin of its own: its use writes it', async () => {
    const { el, fixture } = await render();
    expect(el.querySelector('[role="tablist"]')?.className).not.toMatch(/\bmb-\d/);
    expect(el.querySelector('nas-tabs')?.classList.contains('block')).toBe(true);
    fixture.nativeElement.remove();
  });
});

@Component({
  imports: [NasTabs, NasTabEnd],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-tabs label="Open documents" testId="docs" [tabs]="tabs" [(active)]="tab" [wrap]="wrap()">
      <ng-template nasTabEnd let-tab
        ><button type="button" tabindex="-1" aria-hidden="true" [attr.data-close]="tab.id">x</button></ng-template
      >
    </nas-tabs>
  `,
})
class TabsWithEnds {
  readonly tabs: NasTab[] = Array.from({ length: 12 }, (_, i) => ({ id: `doc-${i + 1}`, label: `Document ${i + 1}` }));
  readonly tab = signal<string | null>('doc-1');
  readonly wrap = signal(false);
}

describe('nas-tabs — grown: a slot beside each tab, and a row that holds more than it shows', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  const render = async () => {
    const fixture = TestBed.createComponent(TabsWithEnds);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  };

  it('the slot is drawn beside each tab, after it and never inside it, in a presentational wrapper', async () => {
    const { el, fixture } = await render();
    const ends = [...el.querySelectorAll<HTMLElement>('[data-part="tab-end"]')];
    expect(ends).toHaveLength(12);
    expect(ends[0]!.getAttribute('role')).toBe('presentation');
    expect(ends[0]!.previousElementSibling?.getAttribute('role'), 'right after its tab').toBe('tab');
    expect(el.querySelector('[role="tab"] [data-close]'), 'never inside a tab').toBeNull();
    expect(ends[3]!.querySelector('[data-close]')?.getAttribute('data-close')).toBe('doc-4');
    fixture.nativeElement.remove();
  });

  it('the arrows still move along the tabs alone, past the slots', async () => {
    const { el, fixture } = await render();
    const tabs = [...el.querySelectorAll<HTMLElement>('[role="tab"]')];
    tabs[0]!.focus();
    tabs[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(tabs[1]);
    tabs[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(tabs[11]);
    fixture.nativeElement.remove();
  });

  it('no scroll buttons while every tab shows; past the row, both, out of the tab order and hidden from a reader', async () => {
    const { el, fixture } = await render();
    expect(el.querySelector('[data-part="tabs-scroll-on"]'), 'jsdom lays nothing out: no overflow').toBeNull();
    const row = el.querySelector<HTMLElement>('[role="tablist"]')!;
    vi.spyOn(row, 'scrollWidth', 'get').mockReturnValue(1200);
    vi.spyOn(row, 'clientWidth', 'get').mockReturnValue(400);
    row.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    await fixture.whenStable();
    const back = el.querySelector<HTMLElement>('[data-part="tabs-scroll-back"]')!;
    const on = el.querySelector<HTMLElement>('[data-part="tabs-scroll-on"]')!;
    expect([
      back.getAttribute('tabindex'),
      back.getAttribute('aria-hidden'),
      on.getAttribute('tabindex'),
      on.getAttribute('aria-hidden'),
    ]).toEqual(['-1', 'true', '-1', 'true']);
    expect([back.classList.contains('invisible'), on.classList.contains('invisible')], 'at the start: only more on').toEqual([true, false]);
    expect(
      [back, on].every((button) => button.classList.contains('pointer-coarse:hidden')),
      'a finger swipes the row, which keeps its whole width',
    ).toBe(true);
    fixture.nativeElement.remove();
  });

  it('a scroll button glides the row, and moves it at once for a person who asks for reduced motion', async () => {
    const original = Object.getOwnPropertyDescriptor(window, 'matchMedia');
    try {
      for (const [reduce, behavior] of [
        [false, 'smooth'],
        [true, 'auto'],
      ] as const) {
        const answer = (query: string) =>
          ({ matches: reduce && query.includes('prefers-reduced-motion: reduce'), media: query }) as MediaQueryList;
        Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: answer });
        const { el, fixture } = await render();
        const row = el.querySelector<HTMLElement>('[role="tablist"]')!;
        vi.spyOn(row, 'scrollWidth', 'get').mockReturnValue(1200);
        vi.spyOn(row, 'clientWidth', 'get').mockReturnValue(400);
        row.dispatchEvent(new Event('scroll'));
        fixture.detectChanges();
        await fixture.whenStable();
        const scrolled: (ScrollBehavior | undefined)[] = [];
        row.scrollBy = ((options: ScrollToOptions) => scrolled.push(options.behavior)) as typeof row.scrollBy;
        el.querySelector<HTMLElement>('[data-part="tabs-scroll-on"]')!.click();
        expect(scrolled, reduce ? 'reduced motion: at once' : 'otherwise a glide').toEqual([behavior]);
        fixture.nativeElement.remove();
      }
    } finally {
      if (original) Object.defineProperty(window, 'matchMedia', original);
      else delete (window as { matchMedia?: unknown }).matchMedia;
    }
  });

  it('a row that holds every tab is a plain row, no scroll box; past the row it scrolls along itself', async () => {
    const { el, fixture } = await render();
    const row = el.querySelector<HTMLElement>('[role="tablist"]')!;
    expect([row.classList.contains('flex-nowrap'), row.classList.contains('overflow-x-auto')], 'every tab shows').toEqual([true, false]);
    vi.spyOn(row, 'scrollWidth', 'get').mockReturnValue(1200);
    vi.spyOn(row, 'clientWidth', 'get').mockReturnValue(400);
    row.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(row.classList.contains('overflow-x-auto'), 'past the row').toBe(true);
    fixture.nativeElement.remove();
  });

  it("its element says its look and whether it wraps, for a page's own stylesheet", async () => {
    const { el, fixture } = await render();
    const host = el.querySelector('nas-tabs')!;
    const read = () => [host.getAttribute('data-look'), host.getAttribute('data-wrap')];
    expect(read(), 'a border row that scrolls').toEqual(['border', null]);
    fixture.componentInstance.wrap.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(read(), 'the same row set to wrap').toEqual(['border', '']);
    fixture.nativeElement.remove();
  });

  it('with wrap a full row wraps onto more lines: no scroll box and no button, and a border row lets its tabs shrink', async () => {
    const { el, fixture } = await render();
    fixture.componentInstance.wrap.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const row = el.querySelector<HTMLElement>('[role="tablist"]')!;
    vi.spyOn(row, 'scrollWidth', 'get').mockReturnValue(1200);
    vi.spyOn(row, 'clientWidth', 'get').mockReturnValue(400);
    row.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect({
      nowrap: row.classList.contains('flex-nowrap'),
      scrollBox: row.classList.contains('overflow-x-auto'),
      buttons: el.querySelectorAll('[data-part^="tabs-scroll-"]').length,
      shrinkFixed: el.querySelector('[role="tab"]')!.classList.contains('shrink-0'),
    }).toEqual({ nowrap: false, scrollBox: false, buttons: 0, shrinkFixed: false });
    fixture.nativeElement.remove();
  });
});

/** jsdom lays nothing out: a stand-in row 300 px wide, its tabs each as wide as a test says, scrolled as a browser scrolls it. */
class RowSizes {
  static live: RowSizes[] = [];
  readonly watched = new Set<Element>();
  constructor(private readonly callback: () => void) {
    RowSizes.live.push(this);
  }
  observe(element: Element): void {
    this.watched.add(element);
  }
  unobserve(element: Element): void {
    this.watched.delete(element);
  }
  disconnect(): void {
    this.watched.clear();
  }
  /** A box changed size: every observer that watches it hears, as a browser tells it after layout. */
  static changed(element: Element): void {
    for (const sizes of RowSizes.live) if (sizes.watched.has(element)) sizes.callback();
  }
}

describe('nas-tabs — the open tab stays in view as the row changes size', () => {
  const own = Object.getOwnPropertyDescriptor(window, 'ResizeObserver');
  beforeEach(() => {
    RowSizes.live = [];
    Object.defineProperty(window, 'ResizeObserver', { configurable: true, writable: true, value: RowSizes });
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  });
  afterEach(() => {
    if (own) Object.defineProperty(window, 'ResizeObserver', own);
  });

  const render = async (open: string) => {
    const fixture = TestBed.createComponent(TabsWithEnds);
    fixture.componentInstance.tab.set(open);
    document.body.appendChild(fixture.nativeElement);
    const el = fixture.nativeElement as HTMLElement;
    const width = 300;
    const widths = Array.from({ length: 12 }, () => 100);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    fixture.detectChanges();
    const row = el.querySelector<HTMLElement>('[role="tablist"]')!;
    const tabs = () => [...row.querySelectorAll<HTMLElement>('[role="tab"]')];
    const total = () => widths.reduce((sum, one) => sum + one, 0);
    let left = 0;
    Object.defineProperty(row, 'clientWidth', { configurable: true, get: () => width });
    Object.defineProperty(row, 'scrollWidth', { configurable: true, get: total });
    Object.defineProperty(row, 'scrollLeft', {
      configurable: true,
      get: () => left,
      set: (to: number) => (left = Math.max(0, Math.min(to, total() - width))),
    });
    row.getBoundingClientRect = () => new DOMRect(0, 0, width, 40);
    tabs().forEach((tab, i) => {
      tab.getBoundingClientRect = () => new DOMRect(widths.slice(0, i).reduce((sum, one) => sum + one, 0) - left, 0, widths[i], 40);
    });
    /** Whether the whole of the open tab shows. */
    const inView = () => {
      const box = row.querySelector('[aria-selected="true"]')!.getBoundingClientRect();
      return box.left >= 0 && box.right <= width;
    };
    const grow = async (by: number) => {
      widths.forEach((_, i) => (widths[i]! += by));
      RowSizes.changed(tabs()[0]!);
      await settle();
    };
    const scrollTo = async (to: number) => {
      row.scrollLeft = to;
      row.dispatchEvent(new Event('scroll'));
      await settle();
    };
    await settle();
    RowSizes.changed(row);
    await settle();
    return { fixture, host: fixture.componentInstance, row, settle, inView, grow, scrollTo, at: () => left, done: () => el.remove() };
  };

  it('counts that arrive later widen the tabs: the open one is brought back whole, from either side', async () => {
    const { inView, grow, done } = await render('doc-3');
    expect(inView(), 'the subject is real: it fits at first').toBe(true);
    await grow(40);
    expect(inView()).toBe(true);
    await grow(-60);
    expect(inView()).toBe(true);
    done();
  });

  it('a person who scrolled the row away is left where they are, until another tab opens', async () => {
    const { host, inView, grow, scrollTo, settle, row, at, done } = await render('doc-3');
    await scrollTo(700);
    await grow(10);
    expect([inView(), at()]).toEqual([false, 700]);
    host.tab.set('doc-2');
    await settle();
    RowSizes.changed(row);
    expect(inView(), 'the tab that opened').toBe(true);
    done();
  });

  it('a scroll the browser makes as the row changes size is no person’s', async () => {
    const { inView, grow, row, done } = await render('doc-12');
    expect(inView()).toBe(true);
    // The tabs shrink, so the end the row was scrolled to is nearer: the browser pulls the scroll back and says so first.
    Object.defineProperty(row, 'scrollWidth', { configurable: true, get: () => 900 });
    row.scrollLeft = 600;
    row.dispatchEvent(new Event('scroll'));
    Object.defineProperty(row, 'scrollWidth', { configurable: true, get: () => 1680 });
    await grow(40);
    expect(inView()).toBe(true);
    done();
  });

  it('a row set to wrap that a stylesheet keeps on one line, as touch.css does on a phone, keeps its open tab in view too', async () => {
    const { host, row, inView, grow, settle, done } = await render('doc-1');
    host.wrap.set(true);
    await settle();
    host.tab.set('doc-12');
    await settle();
    expect(inView(), 'as it opens').toBe(true);
    await grow(40);
    expect(inView(), 'as its counts arrive').toBe(true);
    row.scrollLeft = 0;
    RowSizes.changed(row);
    expect(inView(), 'as the row changes size').toBe(true);
    done();
  });
});

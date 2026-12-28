import { TestBed } from '@angular/core/testing';
import { Component, provideZonelessChangeDetection, signal, ChangeDetectionStrategy } from '@angular/core';
import { provideRouter } from '@angular/router';
import { fakeScreen, NAS_DESKTOP, NAS_LANDSCAPE, NAS_PHONE, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import { NasPageHeader } from './page-header';

/** A page header as a page writes it: the act in `[page-actions]`, its outline actions in `<ng-template #more>`. */
@Component({
  imports: [NasPageHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: ` <nas-page-header
      heading="A report with a long name that wraps"
      [inlineTrail]="true"
      size="md"
      [breadcrumbs]="[{ label: 'Reports', route: '/reports' }, { label: 'A report' }]"
    >
      <span page-badges class="badge badge-sm">running</span>
      <ng-container page-actions>
        <button type="button" class="btn btn-primary btn-sm" data-testid="act" (click)="ran.set('act')">Start</button>
      </ng-container>
      <ng-template #more>
        <button type="button" class="btn btn-outline btn-primary btn-sm" data-testid="refresh" (click)="ran.set('refresh')">Refresh</button>
        <button type="button" class="btn btn-outline btn-error btn-sm" data-testid="close" (click)="ran.set('close')">Close</button>
      </ng-template>
    </nas-page-header>
    <button type="button" data-testid="elsewhere">elsewhere</button>`,
})
class HeaderHost {
  readonly ran = signal<string | null>(null);
}

/** A compact record header (`sm`): a button in `[page-actions]`, a bar in its own `[page-badges]` wrapper. */
@Component({
  imports: [NasPageHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: ` <nas-page-header
    heading="Quarterly report: one header, one table, a fixed rail, and the notes"
    size="sm"
    [inlineTrail]="true"
    [breadcrumbs]="[{ label: 'Reports', route: '/reports' }, { label: 'Quarterly report' }]"
  >
    <div page-badges class="order-3 flex basis-full"><span class="badge badge-sm" data-testid="state">closed</span></div>
    <ng-container page-actions><button type="button" class="btn btn-sm btn-square" data-testid="p">P</button></ng-container>
    <ng-template #more><button type="button" class="btn btn-outline btn-primary btn-sm" data-testid="refresh">Refresh</button></ng-template>
  </nas-page-header>`,
})
class CompactHost {}

/** A record page on a short screen: its figures ride the fold as a `div role="button"` that opens a dialog. */
@Component({
  imports: [NasPageHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: ` <nas-page-header heading="A report">
      <ng-template #more>
        <div role="button" tabindex="0" data-testid="figures" (click)="openSpend()"><span data-testid="figure">$3.41</span></div>
        <div role="button" aria-disabled="true" data-testid="figures-off">$0</div>
        <button type="button" class="btn btn-outline btn-primary btn-sm" data-testid="refresh">Refresh</button>
      </ng-template>
    </nas-page-header>
    <button type="button" data-testid="modal">the spend modal's first control</button>`,
})
class FiguresHost {
  readonly opened = signal(0);
  /** As `showModal()` does: the modal takes focus. */
  openSpend(): void {
    this.opened.update((n) => n + 1);
    (document.querySelector('[data-testid="modal"]') as HTMLElement).focus();
  }
}

/**
 * The page header's fold: a `<details>` menu closed by `nasAutoClose`. One header, two screens, and the pair must disagree: at md and up the outline actions sit inline after the
 * act and no fold exists; on a phone the act stays and the outlines are behind "More". Then the fold's keyboard path: Enter
 * on the dots opens it, Tab reaches the page's buttons in their order, Escape closes it with focus back on the dots, focus
 * leaving closes it, and a press runs the page's own handler and closes it.
 */
describe('nas-page-header on a phone — the fold', () => {
  let screen: NasFakeScreen;
  afterEach(() => screen.restore());

  async function render(shape: { readonly width: number; readonly coarse: boolean; readonly height?: number }) {
    screen = fakeScreen(shape);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    const fixture = TestBed.createComponent(HeaderHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    document.body.appendChild(fixture.nativeElement);
    const el = fixture.nativeElement as HTMLElement;
    const by = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    const fold = () => el.querySelector('details[data-part="header-fold"]') as HTMLDetailsElement | null;
    const dots = () => el.querySelector('[data-part="header-fold-trigger"]') as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, el, by, fold, dots, settle };
  }

  it('at md and up the outlines sit inline after the act and there is no fold; on a phone the act stays and the outlines fold', async () => {
    const desk = await render(NAS_DESKTOP);
    const row = desk.by('act')!.parentElement!;
    expect(
      [...row.children].map((c) => c.getAttribute('data-testid')),
      'the act first, the outlines after it, inline',
    ).toEqual(['act', 'refresh', 'close']);
    expect(desk.fold(), 'no fold on a desktop').toBeNull();
    expect(desk.el.querySelector('[data-part="header-back"]'), "the desktop trail, not the phone's link back").toBeNull();
    desk.fixture.nativeElement.remove();

    const phone = await render(NAS_PHONE);
    expect(phone.by('act')?.closest('details'), 'the act stays a button on the page').toBeNull();
    expect(phone.fold(), 'one fold').not.toBeNull();
    expect(phone.dots().getAttribute('aria-label')).toBe('More');
    expect(phone.by('refresh')?.closest('details')).toBe(phone.fold());
    expect(phone.by('close')?.closest('details')).toBe(phone.fold());
    const back = phone.el.querySelector('[data-part="header-back"]') as HTMLAnchorElement;
    expect(
      [back.querySelector('nas-glyph')?.getAttribute('data-glyph'), back.textContent?.replace(/\s+/g, ' ').trim()],
      'the trail is one link back',
    ).toEqual(['back', 'Reports']);
    expect(back.getAttribute('href')).toBe('/reports');
    expect(phone.el.querySelector('h1')?.classList.contains('line-clamp-2'), 'the title wraps to two lines').toBe(true);
    phone.fixture.nativeElement.remove();
  });

  it('from md to xl the actions row wraps when it does not fit; at xl and up it never wraps ', async () => {
    const narrow = await render({ width: 1024, coarse: false });
    expect(narrow.fold(), 'md to xl: the desktop header, no fold').toBeNull();
    expect(narrow.by('act')!.parentElement!.classList.contains('flex-wrap'), 'below xl the actions wrap').toBe(true);
    narrow.fixture.nativeElement.remove();

    const desk = await render(NAS_DESKTOP);
    expect(desk.by('act')!.parentElement!.classList.contains('flex-wrap'), 'at xl and up, never: the desktop as it always was').toBe(false);
    desk.fixture.nativeElement.remove();
  });

  it('a short screen — a phone held sideways, md across — folds as a phone does', async () => {
    const sideways = await render(NAS_LANDSCAPE);
    expect(sideways.fold(), 'one fold').not.toBeNull();
    expect(sideways.by('refresh')?.closest('details')).toBe(sideways.fold());
    expect(sideways.el.querySelector('[data-part="header-back"]'), 'the one link back').not.toBeNull();
    sideways.fixture.nativeElement.remove();
  });

  /**
   * THE COMPACT RECORD HEADER ON A PHONE: the
   * way back, the name, the actions and More share one wrapping row, placed by order, the row and title row flattened into it;
   * a desktop draws the wide header it always drew (the pair disagrees).
   */
  it('sm on a phone: one row — the chevron back, the name, the actions, More — the badges under it; a desktop is unchanged', async () => {
    let mounted = false;
    const mount = async (shape: typeof NAS_PHONE) => {
      if (mounted) screen.restore(); // the afterEach restores the last one
      mounted = true;
      screen = fakeScreen(shape);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
      const fixture = TestBed.createComponent(CompactHost);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      return fixture.nativeElement as HTMLElement;
    };
    const phone = await mount(NAS_PHONE);
    const root = phone.querySelector('nas-page-header > div') as HTMLElement;
    // In classes, never inline styles: one wrapping row, centered.
    expect([...root.classList], 'one wrapping row').toEqual(['flex', 'flex-row', 'flex-wrap', 'items-center', 'gap-x-2', 'gap-y-1']);
    expect(root.getAttribute('style'), 'no inline style').toBeNull();
    const back = root.querySelector(':scope > [data-part="header-back"]') as HTMLAnchorElement;
    expect(
      [back.querySelector('nas-glyph')?.getAttribute('data-glyph'), back.textContent?.replace(/\s+/g, ' ').trim()],
      'the chevron alone',
    ).toEqual(['back', '']);
    expect(back.getAttribute('aria-label'), 'named by where it goes').toBe('Reports');
    const flattened = [...root.querySelectorAll('div')].filter((d) => d.classList.contains('contents'));
    expect(flattened.length, 'the row and the title row flattened into it').toBe(2);
    const h1 = phone.querySelector('h1') as HTMLElement;
    expect(h1.classList.contains('grow') && h1.classList.contains('basis-32'), 'the name takes the room, never under 8rem').toBe(true);
    const actions = phone.querySelector('[data-testid="p"]')!.parentElement as HTMLElement;
    expect(actions.className, 'the actions after the name').toContain('order-1');
    // More follows the actions in the DOM as on screen, so focus moves as the eye does (WCAG 2.4.3).
    const fold = phone.querySelector('[data-part="header-fold"]') as HTMLElement;
    expect(fold.parentElement, "More ends the line, in the actions' own box").toBe(actions);
    expect(fold.previousElementSibling?.getAttribute('data-testid'), 'right after the actions').toBe('p');

    const desk = await mount(NAS_DESKTOP);
    const deskRoot = desk.querySelector('nas-page-header > div') as HTMLElement;
    expect(deskRoot.className, 'the wide header, as ever, its margin left to its use').toBe('flex flex-col gap-1.5');
    expect(desk.querySelector('[style]'), 'no inline style anywhere').toBeNull();
    expect(desk.querySelector('div.contents'), 'neither row flattened on a desktop').toBeNull();
    expect(desk.querySelector('[data-part="header-back"]'), 'the inline trail, no chevron').toBeNull();
  });

  it("the keyboard path: Enter on the dots opens it; Tab reaches the page's buttons in order; Escape closes it, focus on the dots", async () => {
    const { by, fold, dots, settle, fixture } = await render(NAS_PHONE);
    dots().focus();
    dots().click(); // a summary's Enter is its click: the browser opens the details
    await settle();
    expect(fold()!.open).toBe(true);
    const order = [...fold()!.querySelectorAll('button')].map((b) => b.getAttribute('data-testid'));
    expect(order, "Tab from the dots meets the outlines in the page's order").toEqual(['refresh', 'close']);
    by('refresh')!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();
    expect(fold()!.open, 'Escape closes it').toBe(false);
    expect(document.activeElement, 'focus back on the dots, never on a hidden button').toBe(dots());
    fixture.nativeElement.remove();
  });

  it("focus leaving the fold closes it; a press runs the page's handler and closes it", async () => {
    const { by, fold, dots, settle, fixture } = await render(NAS_PHONE);
    dots().click();
    await settle();
    by('close')!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: by('elsewhere') }));
    await settle();
    expect(fold()!.open, 'focus went elsewhere').toBe(false);

    dots().click();
    await settle();
    by('refresh')!.focus();
    by('refresh')!.click();
    await settle();
    expect(fixture.componentInstance.ran(), "the page's own handler").toBe('refresh');
    expect(fold()!.open, 'the press closes the fold').toBe(false);
    expect(document.activeElement, 'an action that kept focus hands it back to the dots').toBe(dots());
    fixture.nativeElement.remove();
  });

  it('a role="button" in the fold that opens a modal closes the fold, and focus stays in the modal; a disabled one leaves it open', async () => {
    screen = fakeScreen(NAS_LANDSCAPE);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    const fixture = TestBed.createComponent(FiguresHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    document.body.appendChild(fixture.nativeElement);
    const el = fixture.nativeElement as HTMLElement;
    const by = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;
    const fold = () => el.querySelector('details[data-part="header-fold"]') as HTMLDetailsElement;
    const dots = () => el.querySelector('[data-part="header-fold-trigger"]') as HTMLElement;

    dots().click();
    expect(fold().open).toBe(true);
    by('figures-off').click();
    expect(fold().open, 'a disabled control ran nothing: the fold stays').toBe(true);
    by('figure').click(); // a tap on a figure inside the strip
    expect(fixture.componentInstance.opened(), "the strip's own handler opened the modal").toBe(1);
    expect(fold().open, 'the fold closes under the modal').toBe(false);
    expect(document.activeElement, 'focus stays where the modal took it').toBe(by('modal'));
    fixture.nativeElement.remove();
  });

  it('a click outside closes it (nasAutoClose); a header with no #more has no fold', async () => {
    const { by, fold, dots, settle, fixture } = await render(NAS_PHONE);
    dots().click();
    await settle();
    by('elsewhere')!.click();
    await settle();
    expect(fold()!.open).toBe(false);
    fixture.nativeElement.remove();

    screen.restore();
    screen = fakeScreen(NAS_PHONE);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    const bare = TestBed.createComponent(NasPageHeader);
    bare.componentRef.setInput('heading', 'Rosters');
    bare.detectChanges();
    expect((bare.nativeElement as HTMLElement).querySelector('details'), 'nothing to fold, no fold').toBeNull();
  });
});

/** A sub-page with its way back: the settings page's shape, and a record page's (its trail kept). */
@Component({
  imports: [NasPageHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: ` <nas-page-header
      heading="Knowledge settings"
      [back]="true"
      [breadcrumbs]="[{ label: 'Knowledge base', route: '/knowledgebase' }, { label: 'Knowledge settings' }]"
    >
      <ng-container page-actions
        ><button type="button" class="btn btn-outline btn-primary btn-sm" data-testid="refresh">Refresh</button></ng-container
      >
    </nas-page-header>
    <nas-page-header
      heading="test 123"
      [back]="true"
      [inlineTrail]="true"
      [breadcrumbs]="[{ label: 'Knowledge base', route: '/knowledgebase' }, { label: 'test 123' }]"
    />`,
})
class BackHost {}

describe('nas-page-header — a sub-page’s way back', () => {
  let screen: NasFakeScreen;
  afterEach(() => screen.restore());

  async function render(shape: { readonly width: number; readonly coarse: boolean }) {
    screen = fakeScreen(shape);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    const fixture = TestBed.createComponent(BackHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('on a desktop the parent is an outline button ahead of the acts, and no crumb row repeats it', async () => {
    const el = await render(NAS_DESKTOP);
    const [settings, record] = [...el.querySelectorAll('nas-page-header')] as HTMLElement[];
    const back = settings.querySelector('[data-part="header-back-button"]') as HTMLAnchorElement;
    expect([back.querySelector('nas-glyph')?.getAttribute('data-glyph'), back.textContent?.replace(/\s+/g, ' ').trim()]).toEqual([
      'back',
      'Knowledge base',
    ]);
    expect(back.getAttribute('href')).toBe('/knowledgebase');
    expect(back.className).toContain('btn-outline');
    expect(back.nextElementSibling?.getAttribute('data-testid'), 'the way back leads the acts').toBe('refresh');
    expect(settings.querySelector('.breadcrumbs'), 'the button is the way up: no crumb row').toBeNull();
    expect(record.querySelector('[data-part="header-back-button"]'), 'a record page keeps its trail and gains the button').not.toBeNull();
    expect(
      record.querySelector('h1')?.parentElement?.querySelector('a[href="/knowledgebase"]:not(.btn)'),
      'its trail stays',
    ).not.toBeNull();
  });

  it('a phone keeps its own one link back, never a second', async () => {
    const el = await render(NAS_PHONE);
    expect(el.querySelector('[data-part="header-back-button"]')).toBeNull();
    expect(el.querySelectorAll('[data-part="header-back"]').length).toBe(2);
  });
});

/** Two pages' trails: one above its title, the second leading its own; and one written with no signal at all. */
@Component({
  imports: [NasPageHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-page-header
      heading="Order 1042"
      [breadcrumbs]="[
        { label: 'Shop', route: '/shop' },
        { label: 'Open orders', route: '/orders?status=open&page=2#newest' },
        { label: 'Order 1042' },
      ]"
    />
    <nas-page-header
      heading="Order 1042"
      [inlineTrail]="true"
      [breadcrumbs]="[{ label: 'Open orders', route: '/orders?status=open' }, { label: 'Order 1042' }]"
    />
    <nas-page-header heading="Profile" [breadcrumbs]="[{ label: 'Settings', route: '/settings' }]" />
    <nas-page-header heading="Profile" [back]="true" [breadcrumbs]="[{ label: 'Open orders', route: '/orders?status=open' }]" />
    <nas-page-header heading="Home" [inlineTrail]="true" />`,
})
class TrailHost {}

/** THE TRAIL is a landmark with a name, its unlinked last crumb the current page, and each crumb's link keeps its query. */
describe('nas-page-header — the trail', () => {
  let screen: NasFakeScreen;
  afterEach(() => screen.restore());

  const headers = async (shape: { readonly width: number; readonly coarse: boolean }) => {
    screen = fakeScreen(shape);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    const fixture = TestBed.createComponent(TrailHost);
    fixture.detectChanges();
    await fixture.whenStable();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('nas-page-header')];
  };

  it('is a nav named Breadcrumb, above the title or leading it; a header with no crumb to link has none', async () => {
    const all = await headers(NAS_DESKTOP);
    expect(all.map((header) => header.querySelector('nav')?.getAttribute('aria-label') ?? null)).toEqual([
      'Breadcrumb',
      'Breadcrumb',
      'Breadcrumb',
      null,
      null,
    ]);
    expect(all[1]!.querySelector('nav')?.contains(all[1]!.querySelector('h1')), 'the title is no part of it').toBe(false);
  });

  it('a leading trail too long for its line goes on to the next one, each crumb whole; a title with no trail keeps its row', async () => {
    const all = await headers(NAS_DESKTOP);
    const wraps = (header: HTMLElement) => header.querySelector('h1')!.parentElement!.classList.contains('flex-wrap');
    expect([wraps(all[1]!), wraps(all[0]!), wraps(all[4]!)]).toEqual([true, false, false]);
  });

  it('the last crumb is the current page when it links nowhere; a linked last crumb is a page above this one', async () => {
    const [orders, , profile] = await headers(NAS_DESKTOP);
    const current = [...orders!.querySelectorAll('[aria-current="page"]')];
    expect(current.map((crumb) => crumb.textContent?.trim())).toEqual(['Order 1042']);
    expect(profile!.querySelector('[aria-current]')).toBeNull();
  });

  it("each crumb's link keeps its query and its fragment, in every place a crumb is drawn", async () => {
    const wide = await headers(NAS_DESKTOP);
    const links = (header: HTMLElement) => [...header.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(wide.map(links)).toEqual([
      ['/shop', '/orders?status=open&page=2#newest'],
      ['/orders?status=open'],
      ['/settings'],
      ['/orders?status=open'],
      [],
    ]);
    screen.restore();
    TestBed.resetTestingModule();
    expect((await headers(NAS_PHONE)).map(links), 'the one link back on a phone').toEqual([
      ['/orders?status=open&page=2#newest'],
      ['/orders?status=open'],
      ['/settings'],
      ['/orders?status=open'],
      [],
    ]);
  });
});

/** A page inside another's region: its header's title one level down. */
@Component({
  imports: [NasPageHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-page-header heading="Rosters" [level]="level()"
    ><span page-badges class="badge badge-sm">2 connected</span></nas-page-header
  >`,
})
class LevelHost {
  readonly level = signal<1 | 2 | 3 | 4 | 5 | 6>(1);
}

/**
 * THE TITLE'S LEVEL IS THE PAGE'S: an h1 unless the page says otherwise, one element at whichever
 * level, its look the same; the badges are no heading (no `role="heading"`), read with the title by their part.
 */
describe("nas-page-header — the title's level, and the badges no heading", () => {
  let screen: NasFakeScreen;
  afterEach(() => screen.restore());

  it('an h1 by default; the level a page gives draws that heading, its look the same', async () => {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    const fixture = TestBed.createComponent(LevelHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const h1 = el.querySelector('h1') as HTMLElement;
    expect([h1.textContent?.trim(), h1.className]).toEqual(['Rosters', 'text-2xl font-bold']);
    fixture.componentInstance.level.set(2);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.querySelector('h1')).toBeNull();
    expect([el.querySelector('h2')?.textContent?.trim(), el.querySelector('h2')?.className]).toEqual(['Rosters', 'text-2xl font-bold']);
    const badges = el.querySelector('[data-part="header-badges"]') as HTMLElement;
    expect([badges.hasAttribute('role'), badges.hasAttribute('aria-level'), badges.textContent?.trim()]).toEqual([
      false,
      false,
      '2 connected',
    ]);
  });
});

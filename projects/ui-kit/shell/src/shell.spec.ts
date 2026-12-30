import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  InjectionToken,
  inject,
  input,
  provideZonelessChangeDetection,
  signal,
  type Type,
  type WritableSignal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { fakeScreen, NAS_DESKTOP, NAS_LANDSCAPE, NAS_PHONE, type NasFakeScreen, type NasScreenShape } from '@naswerks/ui-kit/testing';
import { NasStorage, NasThemeState, provideThemes } from '@naswerks/ui-kit/theme';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import {
  NAS_SHELL,
  badgeCount,
  badgeTone,
  dockOverflow,
  menuOf,
  provideNasShell,
  showsItem,
  visibleMenu,
  type NasNavGroup,
  type NasNavItem,
  type NasShellConfig,
} from './config';
import { isOnOrUnder, openOnPath, pathOf, sectionsNamed } from './expansion';
import { NasFooter } from './footer';
import { NasMobileMenu } from './mobile-menu';
import { NasNavbar } from './navbar';
import { NasNavTree } from './nav-tree';
import { NasShell } from './shell';
import { NasSidebar } from './sidebar';
import { NAS_SHELL_KEYS, NasShellState } from './state';

type Access = { readonly role: string } | 'public';
const refuseAdmin = (item: NasNavItem<Access>) => !(typeof item.access === 'object' && item.access.role === 'Admin');

/** A small application's navigation: a group with a badge and a section, and a ruled group with one page only an admin sees. */
const MENU: NasNavGroup<Access>[] = [
  {
    label: 'Library',
    items: [
      { icon: 'icons/sources.svg', label: 'Sources', route: '/sources', dock: true },
      { icon: 'icons/jobs.svg', label: 'Jobs', route: '/jobs', badge: 'jobs', dock: true, tag: 'new' },
      { icon: 'icons/reports.svg', label: 'Reports', route: null, children: [{ label: 'Weekly', route: '/weekly', tag: 'updated' }] },
    ],
  },
  {
    label: 'Admin',
    separator: true,
    items: [{ icon: 'icons/check.svg', label: 'Checks', route: '/checks', access: { role: 'Admin' }, dock: true }],
  },
];
const CONFIG: NasShellConfig<Access> = {
  appName: 'Example',
  logo: 'icons/logo.svg',
  menu: MENU,
  links: [
    { label: 'Guide', href: 'https://example.org/guide' },
    { label: 'Source', href: 'https://example.org/source' },
  ],
  badges: { jobs: signal(3) },
};
const UNDOCKED: NasShellConfig<Access> = {
  ...CONFIG,
  menu: MENU.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i, dock: false })) })),
};

/** The open sidebar's width: the variable a host may set, and 15rem without it. */
const OPEN_WIDTH = 'w-(--nas-sidebar-width,15rem)';

/** A host's icon component: it takes the one input the shell hands it. */
@Component({
  selector: 'host-icon',
  template: `<i data-host-icon [attr.data-icon]="icon()"></i>`,
  changeDetection: ChangeDetectionStrategy.Eager,
})
class HostIcon {
  readonly icon = input.required<string>();
}

/** A host's line at the footer's end. */
@Component({ selector: 'host-build', template: `<span data-host-build>v1.2.3</span>`, changeDetection: ChangeDetectionStrategy.Eager })
class HostBuild {}

@Component({
  imports: [NasShell, NasSidebar, NasNavbar, NasFooter],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-shell>
    <div shell-backdrop data-backdrop></div>
    <nas-sidebar shell-sidebar />
    <nas-navbar shell-navbar>
      <ng-container ngProjectAs="[navbar-center]"><nav data-tabs>Tabs</nav></ng-container>
      <ng-container ngProjectAs="[navbar-end]"><button type="button" data-end>End</button></ng-container>
    </nas-navbar>
    <p data-page>The page</p>
    <nas-footer shell-footer />
  </nas-shell>`,
})
class ShellHost {}

function memoryStorage(seed: Record<string, string> = {}) {
  const kept = new Map(Object.entries(seed));
  const storage: NasStorage = { read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) };
  return { storage, kept };
}

let screen: NasFakeScreen | undefined;
afterEach(() => {
  screen?.restore();
  screen = undefined;
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-scheme');
});

async function mount<T>(
  component: Type<T>,
  options: {
    config?: NasShellConfig<Access>;
    shape?: NasScreenShape;
    url?: string;
    /** The address the browser opened, with the router's first navigation still to come. */
    opened?: string;
    seed?: Record<string, string>;
    plain?: boolean;
    inputs?: Record<string, unknown>;
  } = {},
) {
  screen?.restore();
  screen = fakeScreen(options.shape ?? NAS_DESKTOP);
  TestBed.resetTestingModule();
  const { storage, kept } = memoryStorage(options.seed);
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([{ path: '**', children: [] }]),
      { provide: NasStorage, useValue: storage },
      provideThemes([NAS_EXAMPLE_THEME], { plain: ['light'], ...(options.plain ? { defaultTheme: 'light' } : {}) }),
      provideNasShell(options.config ?? CONFIG),
    ],
  });
  const router = TestBed.inject(Router);
  if (options.opened) TestBed.inject(Location).go(options.opened);
  else await router.navigateByUrl(options.url ?? '/');
  const fixture = TestBed.createComponent(component);
  for (const [name, value] of Object.entries(options.inputs ?? {})) fixture.componentRef.setInput(name, value);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  const el = fixture.nativeElement as HTMLElement;
  return {
    el,
    router,
    settle,
    kept,
    instance: fixture.componentInstance,
    state: TestBed.inject(NasShellState),
    go: async (to: string) => (await router.navigateByUrl(to), await settle()),
  };
}

describe('the shell config and the navigation model', () => {
  it('provides a value, or a factory run in an injection context', () => {
    const COUNT = new InjectionToken<number>('COUNT');
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: COUNT, useValue: 7 },
        provideNasShell(() => ({ ...CONFIG, badges: { n: signal(inject(COUNT)) } })),
      ],
    });
    expect(badgeCount(TestBed.inject(NAS_SHELL), 'n')).toBe(7);
  });

  it('shows every item by default; a predicate hides what it refuses and drops a group it empties, the item objects kept', () => {
    expect(visibleMenu(MENU).map((g) => g.label)).toEqual(['Library', 'Admin']);
    expect(visibleMenu(MENU, refuseAdmin).map((g) => g.label)).toEqual(['Library']);
    expect(visibleMenu(MENU)[0]!.items[0]).toBe(MENU[0]!.items[0]);
    expect(visibleMenu([{ label: 'Empty', items: [] }], () => false).map((g) => g.label)).toEqual(['Empty']);
  });

  it('a badge reads live, 0 where there is none, and as a warning unless the application names another tone', () => {
    const count = signal(3);
    const config: NasShellConfig = { ...CONFIG, badges: { jobs: count }, badgeTones: { running: 'info' } };
    count.set(5);
    expect([badgeCount(config, 'jobs'), badgeCount(config, undefined), badgeCount(config, 'nope')]).toEqual([5, 0, 0]);
    expect([badgeTone(config, 'jobs'), badgeTone(config, 'running')]).toEqual(['warning', 'info']);
  });

  it('the menu is a list or a signal of one; the dock holds five and names a sixth', () => {
    const live = signal<readonly NasNavGroup[]>(MENU);
    expect(menuOf({ ...CONFIG, menu: live })).toBe(live);
    expect(menuOf(CONFIG)()).toBe(MENU);
    const six = [{ label: 'G', items: Array.from({ length: 6 }, (_, i) => ({ label: `P${i}`, route: `/p${i}`, dock: true })) }];
    expect(dockOverflow(six)).toEqual(['6 items flagged for the dock (P0, P1, P2, P3, P4, P5); it holds 5']);
    expect(dockOverflow(MENU)).toEqual([]);
  });

  it("the rules: a path, a route's pages, the sections a path opens, the sections named to open, and canShow at every depth", () => {
    expect([pathOf('/a/b?x=1#y'), pathOf('a')]).toEqual(['/a/b', '/a']);
    expect([isOnOrUnder('/a', '/a/b'), isOnOrUnder('/a', '/ab'), isOnOrUnder('/', '/a'), isOnOrUnder(null, '/a')]).toEqual([
      true,
      false,
      false,
      false,
    ]);
    const items = MENU.flatMap((g) => g.items);
    expect(openOnPath(items, '/weekly').map((i) => i.label)).toEqual(['Reports']);
    expect(openOnPath(items, '/sources')).toEqual([]);
    expect(sectionsNamed(items, ['Reports']).map((i) => i.label)).toEqual(['Reports']);
    const section: NasNavItem<Access> = { label: 'S', route: null, children: [{ label: 'X', route: '/x', access: { role: 'Admin' } }] };
    expect([showsItem(section), showsItem(section, refuseAdmin)]).toEqual([true, false]);
  });
});

for (const form of ['sidebar', 'mobile-menu'] as const) {
  describe(`the menu tree in the ${form} form`, () => {
    const tree = (url = '/', inputs: Record<string, unknown> = {}, config: NasShellConfig<Access> = CONFIG) =>
      mount(NasNavTree, { url, config, inputs: { form, ...inputs } });
    const link = (el: HTMLElement, href: string) => el.querySelector<HTMLAnchorElement>(`a[href="${href}"]`);
    const toggle = (el: HTMLElement, label: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')].find((b) => b.textContent?.includes(label)) ?? null;

    it('matches its golden on a page under a section: the section open, the leaf active, the tags beside their labels', async () => {
      const { el } = await tree('/weekly');
      expect(link(el, '/weekly')?.getAttribute('aria-current'), 'the subject is real').toBe('page');
      expectGolden(goldenPath('ui', `nav-tree--${form}.html`), serializeForGolden(el));
    });

    it("a row with a page is a link, active on its page alone; another site's row is a plain link to exactly its address", async () => {
      const away: NasShellConfig<Access> = {
        ...CONFIG,
        menu: [{ label: 'Sites', items: [{ label: 'Elsewhere', route: null, href: 'https://example.org/' }] }],
      };
      expect(link((await tree('/', {}, away)).el, 'https://example.org/')?.textContent).toContain('Elsewhere');
      const { el } = await tree('/sources');
      expect(link(el, '/sources')!.getAttribute('aria-current')).toBe('page');
      expect(link(el, '/jobs')!.getAttribute('aria-current')).toBeNull();
    });

    it('a section with no page is one button that opens its children, and opens on a navigation under it, staying open after', async () => {
      const { el, settle, go } = await tree('/');
      expect(link(el, '/weekly')).toBeNull();
      toggle(el, 'Reports')!.click();
      await settle();
      expect(link(el, '/weekly')).not.toBeNull();
      toggle(el, 'Reports')!.click();
      await settle();
      await go('/weekly');
      expect(toggle(el, 'Reports')!.getAttribute('aria-expanded')).toBe('true');
      await go('/sources');
      expect(toggle(el, 'Reports')!.getAttribute('aria-expanded'), 'opened stays open until closed').toBe('true');
    });

    it('canShow at every depth: a refused page is not drawn, and the group it empties is dropped (the pair disagrees)', async () => {
      expect((await tree('/')).el.textContent).toContain('Checks');
      const refused = (await tree('/', {}, { ...CONFIG, canShow: refuseAdmin })).el.textContent;
      expect(refused).not.toContain('Checks');
      expect(refused).not.toContain('Admin');
    });

    it("a tag is a short word beside its row's label, apart from the count", async () => {
      const { el } = await tree('/weekly');
      const tags = [...el.querySelectorAll('[data-part="nav-tag"]')].map((t) => [
        t.textContent?.trim(),
        t.closest('a')?.getAttribute('href'),
      ]);
      expect(tags).toEqual([
        ['new', '/jobs'],
        ['updated', '/weekly'],
      ]);
    });

    it("a row's link says it was pressed; a section's button does not (the pair disagrees)", async () => {
      const { el, settle, instance } = await tree('/');
      let pressed = 0;
      instance.linkPressed.subscribe(() => pressed++);
      toggle(el, 'Reports')!.click();
      await settle();
      expect(pressed).toBe(0);
      link(el, '/sources')!.click();
      await settle();
      expect(pressed).toBe(1);
    });
  });
}

/** A menu of words whose groups open and close: one always open, one with its own color, and one with no icon. */
const GROUPED: NasNavGroup<Access>[] = [
  { label: 'About', icon: 'icons/person.svg', items: [{ label: 'Home', route: '/' }] },
  {
    label: 'Projects',
    icon: 'icons/projects.svg',
    tone: 'accent',
    collapsible: true,
    items: [
      { label: 'One', route: '/projects/one' },
      { label: 'Two', route: '/projects/two', access: { role: 'Admin' } },
    ],
  },
  { label: 'Notes', collapsible: true, items: [{ label: 'Today', route: '/notes/today' }] },
];

for (const form of ['sidebar', 'mobile-menu'] as const) {
  describe(`a group of the menu with an icon, or one that opens and closes, in the ${form} form`, () => {
    const tree = (url = '/', inputs: Record<string, unknown> = {}, config: NasShellConfig<Access> = { ...CONFIG, menu: GROUPED }) =>
      mount(NasNavTree, { url, config, inputs: { form, ...inputs } });
    const heading = (el: HTMLElement, label: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('[data-part="nav-group-toggle"]')].find((b) => b.textContent?.includes(label))!;
    const open = (el: HTMLElement) =>
      [...el.querySelectorAll('[data-part="nav-group-toggle"]')].map((b) => [b.textContent?.trim(), b.getAttribute('aria-expanded')]);
    const links = (el: HTMLElement) => [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));

    it('matches its golden on a page of a group that opens: its rows beside a line in the tone, the others closed', async () => {
      const { el } = await tree('/projects/one');
      expect(open(el), 'the subject is real').toEqual([
        ['Projects', 'true'],
        ['Notes', 'false'],
      ]);
      expectGolden(goldenPath('ui', `nav-tree--groups-${form}.html`), serializeForGolden(el));
    });

    it('closed on arrival, a group that is not collapsible open and no button; a press opens its rows, and a second closes them', async () => {
      const { el, settle } = await tree('/');
      expect(open(el)).toEqual([
        ['Projects', 'false'],
        ['Notes', 'false'],
      ]);
      expect(links(el)).toEqual(['/']);
      heading(el, 'Notes').click();
      await settle();
      expect(links(el)).toEqual(['/', '/notes/today']);
      heading(el, 'Notes').click();
      await settle();
      expect(links(el)).toEqual(['/']);
    });

    it('is open for the page the browser opened before the router has navigated, so a page drawn on a server keeps its menu', async () => {
      const { el, router } = await mount(NasNavTree, {
        opened: '/notes/today?tab=2#top',
        config: { ...CONFIG, menu: GROUPED },
        inputs: { form },
      });
      expect(router.navigated, 'the subject is real: no navigation yet').toBe(false);
      expect(open(el)).toEqual([
        ['Projects', 'false'],
        ['Notes', 'true'],
      ]);
    });

    it('opens on a navigation to one of its rows, and what is open stays open after', async () => {
      const { el, go } = await tree('/');
      await go('/notes/today');
      expect(open(el)[1]).toEqual(['Notes', 'true']);
      await go('/projects/one');
      expect(open(el)).toEqual([
        ['Projects', 'true'],
        ['Notes', 'true'],
      ]);
    });

    it('stays open while who may see a row changes, and is dropped once no row of it shows', async () => {
      const level = signal<'admin' | 'member' | 'none'>('admin');
      const canShow = (item: NasNavItem<Access>) =>
        level() === 'admin' ? true : level() === 'member' ? refuseAdmin(item) : !item.route?.startsWith('/projects');
      const { el, settle } = await tree('/', {}, { ...CONFIG, menu: GROUPED, canShow });
      heading(el, 'Projects').click();
      await settle();
      expect(links(el)).toEqual(['/', '/projects/one', '/projects/two']);
      level.set('member');
      await settle();
      expect(links(el), 'still open, one row fewer').toEqual(['/', '/projects/one']);
      level.set('none');
      await settle();
      expect(el.textContent).not.toContain('Projects');
      level.set('admin');
      await settle();
      expect(links(el), 'open as it was left').toEqual(['/', '/projects/one', '/projects/two']);
    });

    it("never asks the host's canShow about a group", async () => {
      const asked: string[] = [];
      const canShow = (item: NasNavItem<Access>) => {
        asked.push(item.label);
        return true;
      };
      await tree('/projects/one', {}, { ...CONFIG, menu: GROUPED, canShow });
      expect(asked).toContain('One');
      expect(asked.filter((label) => ['About', 'Projects', 'Notes'].includes(label))).toEqual([]);
    });

    it('openSections opens a group by its label, as it does a section', async () => {
      const { el } = await tree('/', { openSections: ['Projects'] });
      expect(open(el)).toEqual([
        ['Projects', 'true'],
        ['Notes', 'false'],
      ]);
    });

    it("names an open group's list by the group, and gives its button a test id by its label", async () => {
      const { el } = await tree('/projects/one', { testId: 'nav' });
      expect([...el.querySelectorAll('ul[aria-label]')].map((list) => list.getAttribute('aria-label'))).toEqual(['About', 'Projects']);
      expect(heading(el, 'Notes').getAttribute('data-testid')).toBe('nav-group-Notes');
    });

    it("the icon wears the group's tone, primary when it names none, and is the host's own component", async () => {
      const { el } = await tree('/', {}, { ...CONFIG, menu: GROUPED, icon: HostIcon });
      const icons = [...el.querySelectorAll('[data-part="nav-group-icon"]')];
      expect(icons.map((icon) => icon.querySelector('[data-host-icon]')?.getAttribute('data-icon'))).toEqual([
        'icons/person.svg',
        'icons/projects.svg',
      ]);
      expect(icons.map((icon) => icon.className.match(/nas-text-\w+/)?.[0])).toEqual(['nas-text-primary', 'nas-text-accent']);
    });
  });
}

describe('a group that opens and closes, beyond the menu tree', () => {
  const WITH_ICONS: NasNavGroup<Access>[] = [
    {
      label: 'Library',
      icon: 'icons/library.svg',
      collapsible: true,
      items: [{ icon: 'icons/sources.svg', label: 'Sources', route: '/sources', dock: true }],
    },
  ];

  it('on the icon rail its rows show with no heading and no line, closed or not', async () => {
    const { el } = await mount(NasNavTree, { config: { ...CONFIG, menu: WITH_ICONS }, inputs: { collapsed: true } });
    expect(el.querySelector('a[href="/sources"]')).not.toBeNull();
    expect(el.querySelector('[data-part="nav-group-toggle"], [data-part="nav-group-icon"], ul[aria-label]')).toBeNull();
    expect(el.querySelector('ul')!.className).toBe('flex flex-col space-y-1');
  });

  it('the dock holds a flagged page of a closed group', async () => {
    const { el } = await mount(NasSidebar, { config: { ...CONFIG, menu: WITH_ICONS }, shape: NAS_PHONE });
    expect(el.querySelector('[data-part="dock"] a')?.getAttribute('href')).toBe('/sources');
  });

  it("a group's icon alone gives the sidebar no rail: only a row's icon has a place on one", async () => {
    const { el } = await mount(NasSidebar, { config: { ...CONFIG, menu: GROUPED } });
    expect(el.querySelector('[data-part="sidebar-toggle"]')).toBeNull();
  });
});

describe("the sidebar's icon rail", () => {
  it("draws no child, no chevron and no group name, even on a child's page; its rows stay links", async () => {
    const { el } = await mount(NasNavTree, { url: '/weekly', inputs: { collapsed: true } });
    expect(el.querySelector('a[href="/sources"]')).not.toBeNull();
    expect(el.querySelector('a[href="/weekly"]')).toBeNull();
    expect(el.querySelector('button[aria-label^="Pages in"]')).toBeNull();
    expect(el.textContent).not.toContain('Library');
  });

  it('names each row for a screen reader and shows its name on a tooltip, the count with it; open, the words are the name', async () => {
    const menu: NasNavGroup<Access>[] = [
      ...MENU,
      {
        label: 'More',
        items: [
          { icon: 'icons/site.svg', label: 'Elsewhere', route: null, href: 'https://example.org/' },
          { icon: 'icons/guide.svg', label: 'Guide', route: '/guide', children: [{ label: 'Install', route: '/guide/install' }] },
          { icon: 'icons/note.svg', label: 'A note', route: null },
        ],
      },
    ];
    const rows = async (collapsed: boolean) => {
      const { el } = await mount(NasNavTree, { config: { ...CONFIG, menu }, inputs: { collapsed } });
      // As a person comes to a row: Tab, and at once the focus it moves, however slow the machine.
      vi.useFakeTimers({ toFake: ['Date'] });
      const said = [...el.querySelectorAll<HTMLElement>('li > :is(a, button), li > div > a')].map((row) => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        row.focus();
        return [row.getAttribute('aria-label'), document.querySelector('[data-part="tooltip"]')?.textContent ?? null];
      });
      vi.useRealTimers();
      return said;
    };
    const named = ['Sources', 'Jobs: 3', 'Reports', 'Checks', 'Elsewhere', 'Guide'].map((name) => [name, name]);
    expect(await rows(true)).toEqual(named);
    expect((await rows(false)).flat().filter((words) => words !== null)).toEqual([]);
    const { el } = await mount(NasNavTree, { config: { ...CONFIG, menu }, inputs: { collapsed: true } });
    expect(el.querySelector('[role="img"]')?.getAttribute('aria-label'), 'a row that opens nothing is a named picture').toBe('A note');
  });

  const railOf = (el: HTMLElement) => ({
    folded: el.querySelector('nav')!.classList.contains('w-16'),
    section: el.querySelector<HTMLButtonElement>('nas-nav-tree button[aria-expanded]')!,
    page: el.querySelector('nas-nav-tree a[href="/weekly"]'),
  });

  it('a section with no page of its own opens the sidebar for the visit, itself open and focused; pressed again it closes', async () => {
    const { el, settle, kept } = await mount(NasSidebar, { shape: { width: 820, coarse: true } });
    expect([railOf(el).folded, railOf(el).page]).toEqual([true, null]);
    railOf(el).section.click();
    await settle();
    const { folded, section, page } = railOf(el);
    expect([folded, section.getAttribute('aria-expanded')]).toEqual([false, 'true']);
    expect(page).not.toBeNull();
    expect(document.activeElement).toBe(section);
    expect(kept.has(NAS_SHELL_KEYS.showSideBar), 'never written below xl').toBe(false);
    section.click();
    await settle();
    expect([railOf(el).folded, railOf(el).page], 'the sidebar stays open').toEqual([false, null]);
  });

  it('from xl the choice is kept, as the toggle keeps it; a section open before the fold is open after it, never closed by the press', async () => {
    const { el, settle, kept } = await mount(NasSidebar, { url: '/weekly', seed: { [NAS_SHELL_KEYS.showSideBar]: 'false' } });
    expect(railOf(el).section.getAttribute('aria-expanded'), 'the rail shows no page').toBe('false');
    railOf(el).section.click();
    await settle();
    expect(railOf(el).section.getAttribute('aria-expanded')).toBe('true');
    expect(railOf(el).page).not.toBeNull();
    expect(kept.get(NAS_SHELL_KEYS.showSideBar)).toBe('true');
  });

  it('a section with a page of its own goes to it, and the rail stays folded', async () => {
    const menu: NasNavGroup<Access>[] = [
      { label: 'G', items: [{ icon: 'icons/guide.svg', label: 'Guide', route: '/guide', children: [{ label: 'Install', route: '/i' }] }] },
    ];
    const { el, settle, router } = await mount(NasSidebar, { config: { ...CONFIG, menu }, shape: { width: 820, coarse: true } });
    el.querySelector<HTMLAnchorElement>('nas-nav-tree a[href="/guide"]')!.click();
    await settle();
    expect(router.url).toBe('/guide');
    expect(el.querySelector('nav')!.classList.contains('w-16')).toBe(true);
  });
});

describe('the three navigation seams', () => {
  it("the navbar's center slot holds a host's tabs, apart from its end", async () => {
    const { el } = await mount(ShellHost);
    expect(el.querySelector('[data-part="navbar-center"] [data-tabs]')).not.toBeNull();
    expect(el.querySelector('[data-part="navbar-end"] [data-end]')).not.toBeNull();
    expect(el.querySelector('[data-part="navbar-end"] [data-tabs]')).toBeNull();
  });

  it('the menu as a signal: the sidebar and the mobile menu follow when the area changes it', async () => {
    const live: WritableSignal<readonly NasNavGroup<Access>[]> = signal(MENU);
    const { el, state, settle } = await mount(ShellHost, { config: { ...CONFIG, menu: live } });
    state.showMobileMenu(true);
    await settle();
    const sidebarText = () => el.querySelector('nas-sidebar nas-nav-tree')!.textContent ?? '';
    const sheetText = () => el.querySelector('nas-mobile-menu nas-nav-tree')!.textContent ?? '';
    expect([sidebarText(), sheetText()].every((t) => t.includes('Sources'))).toBe(true);
    live.set([{ label: 'Settings', items: [{ label: 'Profile', route: '/profile' }] }]);
    await settle();
    expect([sidebarText(), sheetText()].map((t) => [t.includes('Profile'), t.includes('Sources')])).toEqual([
      [true, false],
      [true, false],
    ]);
  });
});

describe('the frame', () => {
  it('matches its golden: the backdrop slot, the skip link, and each slot in its box', async () => {
    const { el } = await mount(ShellHost);
    expectGolden(goldenPath('ui', 'shell--frame.html'), serializeForGolden(el.querySelector('nas-shell')!));
  });

  it('each slot lands in its box: the backdrop first, the sidebar beside the column, the bar, the page and the footer down it', async () => {
    const { el } = await mount(ShellHost);
    const shell = el.querySelector('nas-shell')!;
    expect(shell.firstElementChild?.hasAttribute('data-backdrop')).toBe(true);
    const frame = shell.querySelector(':scope > [data-part="shell-frame"]')!;
    expect(frame.querySelector(':scope > nas-sidebar')).not.toBeNull();
    const column = frame.querySelector(':scope > [data-part="shell-column"]')!;
    expect([...column.children].map((c) => c.tagName.toLowerCase())).toEqual(['nas-navbar', 'main', 'nas-footer']);
    expect(column.querySelector('main [data-page]')).not.toBeNull();
  });

  it("the anti-bleed chain is the frame's own: a clamped frame, a column that may shrink, one scroll area", async () => {
    const { el } = await mount(ShellHost);
    const classes = (part: string) => el.querySelector(`[data-part="${part}"]`)!.className.split(' ');
    expect(classes('shell-frame')).toEqual(expect.arrayContaining(['h-dvh', 'overflow-clip', 'relative']));
    expect(classes('shell-column')).toContain('min-w-0');
    expect(classes('shell-content')).toContain('overflow-auto');
  });

  it('the skip link is the first focusable element and moves focus into the page with no navigation', async () => {
    const { el, router } = await mount(ShellHost, { url: '/sources?x=1' });
    const skip = el.querySelector('nas-shell a') as HTMLAnchorElement;
    expect(skip.getAttribute('data-part')).toBe('skip-link');
    const page = el.querySelector('main')!;
    expect(skip.getAttribute('href'), "this page's own address, at the page's area").toBe(`/sources?x=1#${page.id}`);
    skip.click();
    expect(document.activeElement).toBe(page);
    expect(router.url).toBe('/sources?x=1');
  });

  it("two shells on one page never share the id of the page's area; a host that links to it gives its own", async () => {
    const { el } = await mount(NasShell);
    const second = TestBed.createComponent(NasShell);
    second.detectChanges();
    const [one, two] = [el, second.nativeElement as HTMLElement].map((shell) => shell.querySelector('main')!.id);
    expect(one).toBeTruthy();
    expect(two).toBeTruthy();
    expect(one).not.toBe(two);
    second.componentRef.setInput('contentId', 'main-content');
    second.detectChanges();
    const own = second.nativeElement as HTMLElement;
    expect([own.querySelector('main')!.id, own.querySelector('a')!.getAttribute('href')]).toEqual(['main-content', '/#main-content']);
  });

  it('the ground: the well by default, the raised surface where asked (the pair disagrees)', async () => {
    const well = await mount(NasShell);
    expect(well.el.querySelector('main')!.classList.contains('bg-base-300')).toBe(true);
    const raised = await mount(NasShell, { inputs: { ground: 'raised' } });
    expect([
      raised.el.querySelector('main')!.classList.contains('bg-base-100'),
      raised.el.querySelector('main')!.classList.contains('bg-base-300'),
    ]).toEqual([true, false]);
  });

  it("a reader's mark reaches the page's area by the input", async () => {
    const { el } = await mount(NasShell, { inputs: { contentAttributes: { 'data-reader-root': '' } } });
    expect(el.querySelector('main')!.hasAttribute('data-reader-root')).toBe(true);
  });
});

describe("where a page opens in the shell's scroll area", () => {
  /** The shell on a page, its area scrolled as a browser scrolls it: never past `room`, the page's height beyond the area. */
  async function scrolled(url: string) {
    const shell = await mount(ShellHost, { url });
    // What starting an application does: the router follows the browser's Back.
    shell.router.setUpLocationChangeListener();
    const area = shell.el.querySelector('main')!;
    const page = { room: 2000 };
    let top = 0;
    Object.defineProperty(area, 'scrollTop', { get: () => top, set: (to: number) => (top = Math.min(to, page.room)) });
    const back = async () => {
      const arrived = new Promise<void>((done) => {
        const subscription = shell.router.events.subscribe((event) => {
          if (!(event instanceof NavigationEnd)) return;
          subscription.unsubscribe();
          done();
        });
      });
      TestBed.inject(Location).back();
      await arrived;
      await shell.settle();
    };
    return { ...shell, area, page, back };
  }

  it('a new page opens at its top, and going back returns to where the page was left', async () => {
    const { area, go, back } = await scrolled('/sources');
    area.scrollTop = 700;
    await go('/jobs');
    expect(area.scrollTop, 'a new page').toBe(0);
    area.scrollTop = 300;
    await go('/weekly');
    await back();
    expect(area.scrollTop, 'the page before').toBe(300);
    await back();
    expect(area.scrollTop, 'the one before that').toBe(700);
  });

  it('the same page with another query or fragment stays where it is, and so does a navigation that asks to', async () => {
    const { area, go, router, settle } = await scrolled('/sources');
    area.scrollTop = 700;
    await go('/sources?team=north');
    await go('/sources?team=north#rows');
    expect(area.scrollTop).toBe(700);
    await router.navigateByUrl('/jobs', { scroll: 'manual' });
    await settle();
    expect(area.scrollTop).toBe(700);
  });

  it('a page still loading is brought to its place as it grows, until the person scrolls', async () => {
    const { area, page, go, back } = await scrolled('/sources');
    const grow = async (room: number) => {
      page.room = room;
      area.append(document.createElement('p'));
      await new Promise((done) => setTimeout(done));
    };
    area.scrollTop = 700;
    await go('/jobs');
    page.room = 100;
    await back();
    expect(area.scrollTop, 'as far as it goes').toBe(100);
    await grow(900);
    expect(area.scrollTop).toBe(700);

    await go('/jobs');
    page.room = 100;
    await back();
    area.dispatchEvent(new Event('wheel', { bubbles: true }));
    await grow(900);
    expect(area.scrollTop, 'the person has moved: it is left alone').toBe(100);
  });

  it("a page that scrolls inside its frame is kept too: the frame's body returns to its place", async () => {
    const { el, go, back } = await scrolled('/sources');
    const page = el.querySelector('[data-page]')!;
    page.setAttribute('data-part', 'frame-body');
    page.scrollTop = 400;
    await go('/jobs');
    expect(page.scrollTop).toBe(0);
    await back();
    expect(page.scrollTop).toBe(400);
  });
});

describe("the shell's test ids", () => {
  const ids = (el: HTMLElement) => [...el.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid'));

  it('the shell: its frame, its skip link and the page; none without an id', async () => {
    const { el } = await mount(NasShell, { inputs: { testId: 'app' } });
    expect(ids(el)).toEqual(['app-skip', 'app', 'app-content']);
    expect(el.querySelector('[data-testid="app-content"]')?.tagName).toBe('MAIN');
    expect(ids((await mount(NasShell)).el)).toEqual([]);
  });

  it('the sidebar: its toggle, its menu tree by route, the scheme switch and the dock; the tree a section by its label', async () => {
    const { el } = await mount(NasSidebar, { url: '/weekly', inputs: { testId: 'side' } });
    expect(ids(el)).toEqual([
      'side',
      'side-toggle',
      'side-tree',
      'side-tree-row-/sources',
      'side-tree-row-/jobs',
      'side-tree-row-Reports',
      'side-tree-row-/weekly',
      'side-tree-row-/checks',
      'side-scheme',
      'side-dock',
      'side-dock-/sources',
      'side-dock-/jobs',
      'side-dock-/checks',
    ]);
    expect(el.querySelector('[data-testid="side-scheme"]')?.tagName).toBe('INPUT');
  });

  it('a page with children: its link by its route, and the button that opens them', async () => {
    const menu: NasNavGroup[] = [{ label: 'G', items: [{ label: 'Guide', route: '/guide', children: [{ label: 'Go', route: '/go' }] }] }];
    const { el } = await mount(NasNavTree, { inputs: { menu, testId: 'nav' } });
    expect(ids(el)).toEqual(['nav', 'nav-row-/guide', 'nav-toggle-/guide']);
  });

  it('the top bar, its menu button and the mobile menu it opens, with its close button, its tree and its footer', async () => {
    const { el } = await mount(NasNavbar, { shape: NAS_PHONE, inputs: { testId: 'bar' } });
    const found = ids(el);
    expect(found).toEqual(expect.arrayContaining(['bar', 'bar-menu', 'bar-mobile-menu', 'bar-mobile-menu-close', 'bar-mobile-menu-tree']));
    expect(found).toEqual(expect.arrayContaining(['bar-mobile-menu-tree-row-/sources', 'bar-mobile-menu-footer']));
    expect(el.querySelector('[data-testid="bar-mobile-menu"]')?.tagName).toBe('DIALOG');
  });

  it('the footer and its links by their labels', async () => {
    const { el } = await mount(NasFooter, { inputs: { testId: 'foot' } });
    expect(ids(el)).toEqual(['foot', 'foot-link-Guide', 'foot-link-Source']);
  });
});

describe("the shell on a phone, and the sidebar's rail", () => {
  it('the dock: the flagged pages a person sees, one markup at every width, hidden from md by its class', async () => {
    const phone = await mount(ShellHost, { shape: NAS_PHONE });
    const dock = phone.el.querySelector('[data-part="dock"]')!;
    expect([...dock.querySelectorAll('.dock-label')].map((l) => l.textContent?.trim())).toEqual(['Sources', 'Jobs', 'Checks']);
    expect(dock.classList.contains('md:hidden')).toBe(true);
    expect(dock.querySelector('[data-dock-item="/jobs"] .badge')?.textContent?.trim()).toBe('3');
    expect(
      (await mount(ShellHost, { config: UNDOCKED, shape: NAS_PHONE })).el.querySelector('[data-part="dock"]'),
      'none flagged, no dock',
    ).toBeNull();
  });

  it("a dock item for '/' is current on '/' alone; another is current on its page and every page under it", async () => {
    const config: NasShellConfig<Access> = {
      ...CONFIG,
      menu: [
        {
          label: 'Pages',
          items: [
            { label: 'Home', route: '/', dock: true },
            { label: 'Reports', route: '/reports', dock: true },
          ],
        },
      ],
    };
    const { el, go } = await mount(ShellHost, { config, shape: NAS_PHONE, url: '/' });
    const current = () => [...el.querySelectorAll('[data-dock-item][aria-current="page"]')].map((a) => a.getAttribute('data-dock-item'));
    expect(current()).toEqual(['/']);
    await go('/?tab=new');
    expect(current()).toEqual(['/']);
    await go('/reports/weekly');
    expect(current()).toEqual(['/reports']);
  });

  it('below xl the sidebar opens as the rail and its toggle opens it for the visit, never writing the choice; from xl the toggle writes it (the pair disagrees)', async () => {
    const nav = (el: HTMLElement) => el.querySelector('nas-sidebar nav')!;
    const tablet = await mount(ShellHost, { shape: { width: 820, coarse: true } });
    expect(nav(tablet.el).className).toContain('w-16');
    (tablet.el.querySelector('[data-part="sidebar-toggle"]') as HTMLButtonElement).click();
    await tablet.settle();
    expect(nav(tablet.el).className).toContain(OPEN_WIDTH);
    expect(tablet.kept.has(NAS_SHELL_KEYS.showSideBar), 'never written below xl').toBe(false);

    const desk = await mount(ShellHost);
    expect(nav(desk.el).className).toContain(OPEN_WIDTH);
    (desk.el.querySelector('[data-part="sidebar-toggle"]') as HTMLButtonElement).click();
    await desk.settle();
    expect(nav(desk.el).className).toContain('w-16');
    expect(desk.kept.get(NAS_SHELL_KEYS.showSideBar), 'from xl the choice is kept as JSON').toBe('false');
  });

  it('a kept folded choice is read back from nasLayout.showSideBar', async () => {
    const { el } = await mount(ShellHost, { seed: { [NAS_SHELL_KEYS.showSideBar]: 'false' } });
    expect(el.querySelector('nas-sidebar nav')!.className).toContain('w-16');
  });

  it('a page drawn ahead of time keeps its open sidebar below xl, and its toggle folds it for the visit (the pair disagrees)', async () => {
    const marker = document.createElement('div');
    marker.setAttribute('ng-server-context', 'ssg');
    document.body.appendChild(marker);
    try {
      const drawn = await mount(ShellHost, { shape: { width: 820, coarse: true } });
      expect(drawn.el.querySelector('nas-sidebar nav')!.className).toContain(OPEN_WIDTH);
    } finally {
      marker.remove();
    }
    expect((await mount(ShellHost, { shape: { width: 820, coarse: true } })).el.querySelector('nas-sidebar nav')!.className).toContain(
      'w-16',
    );
  });

  it('the state opens the mobile menu and its button says so; Escape, the scrim and a navigation close it through the state', async () => {
    const { el, state, settle, go } = await mount(ShellHost, { shape: NAS_PHONE });
    const button = el.querySelector('button[aria-haspopup="dialog"]') as HTMLButtonElement;
    const sheet = () => el.querySelector('dialog[data-part="mobile-menu"]') as HTMLDialogElement;
    button.click();
    await settle();
    expect([state.mobileMenuShown(), sheet().hasAttribute('open'), button.getAttribute('aria-expanded')]).toEqual([true, true, 'true']);
    const escape = new Event('cancel', { cancelable: true });
    sheet().dispatchEvent(escape);
    await settle();
    expect([escape.defaultPrevented, state.mobileMenuShown()]).toEqual([true, false]);

    state.showMobileMenu(true);
    await settle();
    (sheet().querySelector('nas-nav-tree') as HTMLElement).click();
    await settle();
    expect(state.mobileMenuShown(), 'a tap inside keeps it').toBe(true);
    sheet().click();
    await settle();
    expect(state.mobileMenuShown(), 'the scrim is the dialog itself').toBe(false);

    state.showMobileMenu(true);
    await settle();
    await go('/sources');
    expect(state.mobileMenuShown(), 'a navigation closes it').toBe(false);
  });

  it('matches its golden open, in an application with a dock: the mark, the close, the tree and the footer at its foot', async () => {
    const { el, state, settle } = await mount(ShellHost, { shape: NAS_PHONE });
    state.showMobileMenu(true);
    await settle();
    expectGolden(goldenPath('ui', 'mobile-menu--open.html'), serializeForGolden(el.querySelector('nas-mobile-menu')!));
  });

  it('the footer: with a dock, under the page from md and in the mobile menu on a phone; with none, under the page always (the pair disagrees)', async () => {
    const docked = await mount(ShellHost, { shape: NAS_PHONE });
    const page = docked.el.querySelector('[data-part="page-footer"]')!;
    expect(page.classList.contains('max-md:hidden')).toBe(true);
    expect(docked.el.querySelector('[data-part="sheet-footer"]')).not.toBeNull();
    const undocked = await mount(ShellHost, { config: UNDOCKED, shape: NAS_PHONE });
    expect(undocked.el.querySelector('[data-part="page-footer"]')!.classList.contains('max-md:hidden')).toBe(false);
    expect(undocked.el.querySelector('[data-part="sheet-footer"]')).toBeNull();
  });

  it("with a dock and nothing to show, the mobile menu draws no footer; with a link or the host's own line alone, it draws it", async () => {
    const sheet = async (config: NasShellConfig<Access>) =>
      (await mount(ShellHost, { config, shape: NAS_PHONE })).el.querySelector('[data-part="sheet-footer"]');
    expect(
      await sheet({ ...CONFIG, links: [], footerEnd: undefined }),
      "no link and no line of the host's: no empty strip under a rule",
    ).toBeNull();
    const lineAlone = await sheet({ ...CONFIG, links: [], footerEnd: HostBuild });
    expect([lineAlone?.querySelector('[data-part="footer-links"]'), lineAlone?.querySelector('[data-host-build]') !== null]).toEqual([
      null,
      true,
    ]);
    const linksAlone = await sheet({ ...CONFIG, footerEnd: undefined });
    expect([
      linksAlone?.querySelectorAll('[data-part="footer-links"] a').length ?? 0,
      linksAlone?.querySelector('[data-part="footer-end"]'),
    ]).toEqual([CONFIG.links!.length, null]);
  });

  it('held sideways, the frame keeps its footer after the page in the column', async () => {
    const { el } = await mount(ShellHost, { shape: NAS_LANDSCAPE });
    expect(
      el.querySelector('[data-part="shell-column"] > [data-part="shell-content"] ~ nas-footer [data-part="page-footer"]'),
    ).not.toBeNull();
  });
});

describe("the host's icons, links and line", () => {
  it("the default icon is an <img> of the item's icon; a host's icon component takes the same one input", async () => {
    const plain = await mount(NasSidebar);
    expect(plain.el.querySelector('[data-part="shell-logo"] img')?.getAttribute('src')).toBe('icons/logo.svg');
    const hosted = await mount(NasSidebar, { config: { ...CONFIG, icon: HostIcon } });
    expect(hosted.el.querySelector('[data-part="shell-logo"] [data-host-icon]')?.getAttribute('data-icon')).toBe('icons/logo.svg');
    expect(hosted.el.querySelector('img'), 'no default image beside it').toBeNull();
  });

  it("the footer draws the config's links and the host's line at its end, and neither where the config has none", async () => {
    const { el } = await mount(NasFooter, { config: { ...CONFIG, footerEnd: HostBuild } });
    expect([...el.querySelectorAll('[data-part="footer-links"] a')].map((a) => [a.textContent?.trim(), a.getAttribute('href')])).toEqual([
      ['Guide', 'https://example.org/guide'],
      ['Source', 'https://example.org/source'],
    ]);
    expect(el.querySelector('[data-part="footer-end"] [data-host-build]')).not.toBeNull();
    const bare = await mount(NasFooter, { config: { ...CONFIG, links: [], footerEnd: undefined } });
    expect([bare.el.querySelector('[data-part="footer-links"]'), bare.el.querySelector('[data-part="footer-end"]')]).toEqual([null, null]);
  });

  it('matches its goldens: the footer under the page, and the sidebar as a rail', async () => {
    const footer = await mount(NasFooter, { config: { ...CONFIG, footerEnd: HostBuild } });
    expectGolden(goldenPath('ui', 'footer--page.html'), serializeForGolden(footer.el));
    const rail = await mount(NasSidebar, { shape: { width: 820, coarse: true } });
    expectGolden(goldenPath('ui', 'sidebar--rail.html'), serializeForGolden(rail.el));
  });
});

describe("the sidebar's quick scheme switch", () => {
  it("under an engine theme it shows the scheme and flips it through the theme's state; under a plain theme it is not drawn (the pair disagrees)", async () => {
    const engine = await mount(NasSidebar);
    const toggle = engine.el.querySelector('[data-part="scheme-switch"] input') as HTMLInputElement;
    expect(toggle.getAttribute('aria-label')).toBe('Dark scheme');
    expect(toggle.checked).toBe(false);
    toggle.click();
    await engine.settle();
    expect(TestBed.inject(NasThemeState).scheme()).toBe('dark');
    expect((engine.el.querySelector('[data-part="scheme-switch"] input') as HTMLInputElement).checked).toBe(true);
    const plain = await mount(NasSidebar, { plain: true });
    expect(plain.el.querySelector('[data-part="scheme-switch"]')).toBeNull();
  });
});

describe("the mobile menu's and the navbar's own markup", () => {
  it('the navbar on a phone: the menu button and the mark, the mobile menu in the page; on a desktop none until shown', async () => {
    const phone = await mount(NasNavbar, { shape: NAS_PHONE });
    expect(phone.el.querySelector('nas-mobile-menu')).not.toBeNull();
    const desk = await mount(NasNavbar);
    expect(desk.el.querySelector('nas-mobile-menu'), 'no second menu on a desktop').toBeNull();
    desk.state.showMobileMenu(true);
    await desk.settle();
    expect(desk.el.querySelector('nas-mobile-menu')).not.toBeNull();
  });

  it("the bar is the page's banner landmark, so the phone row's name sits inside a landmark, and it lies outside the page's area", async () => {
    const phone = await mount(ShellHost, { shape: NAS_PHONE });
    const bar = phone.el.querySelector('nas-navbar > header');
    expect(bar, 'the bar is a header').not.toBeNull();
    // A header is the banner only outside main, nav, aside, section and article.
    expect(bar!.closest('main, nav, aside, section, article')).toBeNull();
    expect(bar!.querySelector('b')?.textContent).toBe('Example');
  });

  it("a row's link in the mobile menu closes it", async () => {
    const { el, state, settle } = await mount(NasMobileMenu, { shape: NAS_PHONE });
    state.showMobileMenu(true);
    await settle();
    (el.querySelector('a[href="/sources"]') as HTMLAnchorElement).click();
    await settle();
    expect(state.mobileMenuShown()).toBe(false);
  });
});

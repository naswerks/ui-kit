import { Injectable, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Action, State, Store, provideStore, type StateContext } from '@ngxs/store';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { NasShellSignals, NasShellState } from '@naswerks/ui-kit/shell';
import { NasThemeSignals, NasThemeState, provideThemes } from '@naswerks/ui-kit/theme';
import {
  NAS_LAYOUT_STORAGE_KEYS,
  NasLayoutState,
  NasSetScheme,
  NasSetTheme,
  NasShowMobileMenu,
  NasToggleScheme,
  NasToggleSidebar,
} from './layout';
import { provideNgxsLayout } from './provide';

/** A host's own state named `layout`, which the add-on's name leaves free. */
@State<{ readonly tab: string }>({ name: 'layout', defaults: { tab: 'home' } })
@Injectable()
class HostLayoutState {}

class Grow {
  static readonly type = '[Planted] Grow';
}

/** A planted state that holds an array and changes it in place: what NGXS's freeze in development refuses. */
@State<{ readonly items: string[] }>({ name: 'planted', defaults: { items: [] } })
@Injectable()
class PlantedState {
  @Action(Grow)
  grow(ctx: StateContext<{ readonly items: string[] }>): void {
    ctx.getState().items.push('x');
  }
}

/** Whether a value is plain data: it survives a trip through JSON unchanged, prototypes included. */
const isPlainData = (value: unknown): boolean => {
  const tripped = JSON.parse(JSON.stringify(value));
  const sameShape = (a: unknown, b: unknown): boolean => {
    if (a === null || typeof a !== 'object') return Object.is(a, b);
    if (Object.getPrototypeOf(a) !== Object.prototype && !Array.isArray(a)) return false;
    return Object.keys(a).every((k) => sameShape((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
  };
  return sameShape(value, tripped);
};

function start(developmentMode = true, extra: unknown[] = []) {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideStore([HostLayoutState, ...(extra as never[])], { developmentMode }),
      provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] }),
      provideNgxsLayout(),
    ],
  });
  const store = TestBed.inject(Store);
  TestBed.tick();
  return { store, state: () => store.selectSnapshot((s: Record<string, unknown>) => s['nasLayout']) };
}

afterEach(() => {
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-scheme');
});

describe('the NGXS add-on', () => {
  it("its state is nasLayout, beside a host's own layout state, with the spec's fields and defaults", () => {
    const { store, state } = start();
    const root = store.snapshot() as Record<string, unknown>;
    expect(Object.keys(root).sort()).toEqual(['layout', 'nasLayout']);
    expect(state()).toEqual({ theme: null, scheme: null, showSideBar: true, showMobileMenu: false });
    expect([store.selectSnapshot(NasLayoutState.showSideBar), store.selectSnapshot(NasLayoutState.theme)]).toEqual([true, null]);
    expect(NAS_LAYOUT_STORAGE_KEYS).toEqual(['nasLayout.theme', 'nasLayout.scheme', 'nasLayout.showSideBar']);
    expect([NasSetTheme.type, NasToggleSidebar.type]).toEqual(['[NasLayout] Set Theme', '[NasLayout] Toggle Sidebar']);
  });

  it('puts the store behind both ports, in place of the signal services', () => {
    start();
    expect(TestBed.inject(NasThemeState) instanceof NasThemeSignals).toBe(false);
    expect(TestBed.inject(NasShellState) instanceof NasShellSignals).toBe(false);
  });

  it('every action runs under the freeze in development, and the state stays plain data after each', () => {
    const { store, state } = start(true);
    const actions = [
      new NasSetTheme('dark'),
      new NasSetScheme('darker'),
      new NasToggleScheme(),
      new NasToggleSidebar(),
      new NasShowMobileMenu(true),
      new NasSetTheme(null),
    ];
    for (const action of actions) {
      expect(() => store.dispatch(action)).not.toThrow();
      expect(isPlainData(state()), (action.constructor as unknown as { type: string }).type).toBe(true);
      expect(Object.isFrozen(state()), 'the freeze is real').toBe(true);
    }
    expect(state()).toEqual({ theme: null, scheme: 'light', showSideBar: false, showMobileMenu: true });
  });

  it('the controls: a state changed in place throws under the freeze, and a class instance fails the plain-data test', () => {
    const { store } = start(true, [PlantedState]);
    let thrown: unknown = null;
    store.dispatch(new Grow()).subscribe({ error: (e) => (thrown = e) });
    expect(String(thrown)).toMatch(/not extensible|read only|frozen/i);
    class Theme {
      readonly id = 'nas-example';
    }
    expect(isPlainData({ theme: new Theme() })).toBe(false);
    expect(isPlainData({ theme: 'nas-example' })).toBe(true);
  });

  it('the ports read and write the store: a theme, a scheme toggled from what is shown, the sidebar and the mobile menu', () => {
    const { state } = start();
    const theme = TestBed.inject(NasThemeState);
    const shell = TestBed.inject(NasShellState);
    expect([theme.theme(), theme.shownTheme(), theme.shownScheme()]).toEqual([null, 'nas-example', 'light']);
    theme.toggleScheme();
    theme.setTheme('dark');
    shell.toggleSidebar();
    shell.showMobileMenu(true);
    expect(state()).toEqual({ theme: 'dark', scheme: 'dark', showSideBar: false, showMobileMenu: true });
    expect([shell.sidebarOpen(), shell.mobileMenuShown()]).toEqual([false, true]);
  });

  it('a theme and a scheme picked in another tab reach the store, as they reach the signal state', () => {
    localStorage.clear();
    const { state } = start();
    for (const [key, value] of [
      ['nasLayout.theme', '"dark"'],
      ['nasLayout.scheme', '"darker"'],
    ] as const) {
      localStorage.setItem(key, value);
      window.dispatchEvent(new StorageEvent('storage', { key, newValue: value, storageArea: localStorage }));
    }
    localStorage.clear();
    expect(state()).toEqual({ theme: 'dark', scheme: 'darker', showSideBar: true, showMobileMenu: false });
  });

  it('a saved id no theme claims is no choice, as the signal state reads it', () => {
    const { store } = start();
    store.dispatch(new NasSetTheme('nas-gone'));
    const theme = TestBed.inject(NasThemeState);
    expect([theme.theme(), theme.shownTheme()]).toEqual([null, 'nas-example']);
  });

  it('the page follows the store: the theme written, and a scheme only under an engine theme', () => {
    const { store } = start();
    store.dispatch(new NasSetScheme('dark'));
    TestBed.tick();
    expect([document.documentElement.getAttribute('data-theme'), document.documentElement.getAttribute('data-scheme')]).toEqual([
      'nas-example',
      'dark',
    ]);
    store.dispatch(new NasSetTheme('light'));
    TestBed.tick();
    expect([document.documentElement.getAttribute('data-theme'), document.documentElement.hasAttribute('data-scheme')]).toEqual([
      'light',
      false,
    ]);
  });
});

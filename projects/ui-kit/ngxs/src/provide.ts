import { DestroyRef, Injectable, computed, inject, makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import { Store, provideStates } from '@ngxs/store';
import type { NasScheme, NasThemeId } from '@naswerks/ui-kit/engine';
import { NasShellState } from '@naswerks/ui-kit/shell';
import {
  injectOsScheme,
  NAS_THEME_KEYS,
  NAS_THEMES,
  NasStorage,
  NasThemeState,
  readJson,
  schemeOf,
  shownSchemeOf,
} from '@naswerks/ui-kit/theme';
import { NasLayoutState, NasSetScheme, NasSetTheme, NasShowMobileMenu, NasToggleScheme, NasToggleSidebar } from './layout';

/** The theme's port over the layout's store; a choice another tab's storage plugin wrote reaches this tab's store too. */
@Injectable()
class NasThemeStore extends NasThemeState {
  private readonly store = inject(Store);
  private readonly registry = inject(NAS_THEMES);
  private readonly os = injectOsScheme();
  private readonly saved = this.store.selectSignal(NasLayoutState.theme);

  readonly theme = computed(() => this.registry.resolve(this.saved()));
  readonly scheme = this.store.selectSignal(NasLayoutState.scheme);
  readonly shownTheme = computed(() => this.theme() ?? this.registry.defaultTheme);
  readonly shownScheme = computed(() => shownSchemeOf(this.registry, this.shownTheme(), this.scheme(), this.os()));

  constructor() {
    super();
    const storage = inject(NasStorage);
    const stops = [
      storage.watch?.(NAS_THEME_KEYS.theme, () => {
        const saved = readJson(storage, NAS_THEME_KEYS.theme);
        this.setTheme(typeof saved === 'string' ? saved : null);
      }),
      storage.watch?.(NAS_THEME_KEYS.scheme, () => this.setScheme(schemeOf(readJson(storage, NAS_THEME_KEYS.scheme)))),
    ];
    inject(DestroyRef).onDestroy(() => stops.forEach((stop) => stop?.()));
  }

  setTheme(theme: NasThemeId | null): void {
    this.store.dispatch(new NasSetTheme(theme));
  }

  setScheme(scheme: NasScheme | null): void {
    this.store.dispatch(new NasSetScheme(scheme));
  }

  toggleScheme(): void {
    this.store.dispatch(new NasToggleScheme());
  }
}

/** The shell's port over the layout's store. */
@Injectable()
class NasShellStore extends NasShellState {
  private readonly store = inject(Store);

  readonly sidebarOpen = this.store.selectSignal(NasLayoutState.showSideBar);
  readonly mobileMenuShown = this.store.selectSignal(NasLayoutState.showMobileMenu);

  toggleSidebar(): void {
    this.store.dispatch(new NasToggleSidebar());
  }

  showMobileMenu(shown: boolean): void {
    this.store.dispatch(new NasShowMobileMenu(shown));
  }
}

/** Keeps the theme and sidebar state in your NGXS store. Add it next to `provideStore(…)`. */
export function provideNgxsLayout(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideStates([NasLayoutState]),
    { provide: NasThemeState, useClass: NasThemeStore },
    { provide: NasShellState, useClass: NasShellStore },
  ]);
}

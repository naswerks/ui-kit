import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Action, Selector, State, type StateContext } from '@ngxs/store';
import type { NasScheme, NasThemeId } from '@naswerks/ui-kit/engine';
import { NAS_OS_DARK_QUERY, NAS_THEMES, shownSchemeOf } from '@naswerks/ui-kit/theme';

/** The theme, mode, sidebar and mobile menu state. */
export interface NasLayoutModel {
  /** The theme the user picked, or null. */
  readonly theme: NasThemeId | null;
  /** The mode the user picked, or null to follow the system. */
  readonly scheme: NasScheme | null;
  /** Whether the sidebar is open. */
  readonly showSideBar: boolean;
  /** Whether the mobile menu is open. */
  readonly showMobileMenu: boolean;
}

/** The starting state. */
export const NAS_LAYOUT_DEFAULTS: NasLayoutModel = { theme: null, scheme: null, showSideBar: true, showMobileMenu: false };

// The keys the layout's choices are kept under, for the host's one storage-plugin setup: spread them into its `keys`. The signal
// services keep the same keys with the same values, so a choice outlives a move between them. Once released, they never change. A
// host that gives the plugin a `namespace` ('atlas') provides `NAS_STORAGE_PREFIX` as the same with a colon ('atlas:').
/** The storage keys to add to the NGXS storage plugin, so choices are remembered. If the plugin has a `namespace`, set `NAS_STORAGE_PREFIX` to it with a colon. */
export const NAS_LAYOUT_STORAGE_KEYS: readonly string[] = ['nasLayout.theme', 'nasLayout.scheme', 'nasLayout.showSideBar'];

/** Sets the theme. Pass null for the default. */
export class NasSetTheme {
  static readonly type = '[NasLayout] Set Theme';
  constructor(readonly theme: NasThemeId | null) {}
}

/** Sets the mode. Pass null to follow the system. */
export class NasSetScheme {
  static readonly type = '[NasLayout] Set Scheme';
  constructor(readonly scheme: NasScheme | null) {}
}

/** Switches between Light and Dark. */
export class NasToggleScheme {
  static readonly type = '[NasLayout] Toggle Scheme';
}

/** Opens or collapses the sidebar. */
export class NasToggleSidebar {
  static readonly type = '[NasLayout] Toggle Sidebar';
}

/** Opens or closes the mobile menu. */
export class NasShowMobileMenu {
  static readonly type = '[NasLayout] Show Mobile Menu';
  constructor(readonly shown: boolean) {}
}

/** The NGXS state, named `nasLayout`. */
@State<NasLayoutModel>({ name: 'nasLayout', defaults: NAS_LAYOUT_DEFAULTS })
@Injectable()
export class NasLayoutState {
  private readonly doc = inject(DOCUMENT);
  private readonly registry = inject(NAS_THEMES);

  /** The theme the person chose, or null. */
  @Selector()
  static theme(state: NasLayoutModel): NasThemeId | null {
    return state.theme;
  }

  /** The scheme the person chose, or null. */
  @Selector()
  static scheme(state: NasLayoutModel): NasScheme | null {
    return state.scheme;
  }

  /** Whether the sidebar is open. */
  @Selector()
  static showSideBar(state: NasLayoutModel): boolean {
    return state.showSideBar;
  }

  /** Whether the mobile menu is open. */
  @Selector()
  static showMobileMenu(state: NasLayoutModel): boolean {
    return state.showMobileMenu;
  }

  /** Sets the theme. */
  @Action(NasSetTheme)
  setTheme(ctx: StateContext<NasLayoutModel>, action: NasSetTheme): void {
    ctx.patchState({ theme: action.theme });
  }

  /** Sets the mode. */
  @Action(NasSetScheme)
  setScheme(ctx: StateContext<NasLayoutModel>, action: NasSetScheme): void {
    ctx.patchState({ scheme: action.scheme });
  }

  /** Switches between Light and Dark. */
  @Action(NasToggleScheme)
  toggleScheme(ctx: StateContext<NasLayoutModel>): void {
    const { theme, scheme } = ctx.getState();
    const os = this.doc.defaultView?.matchMedia?.(NAS_OS_DARK_QUERY).matches ? 'dark' : 'light';
    const shown = shownSchemeOf(this.registry, this.registry.resolve(theme) ?? this.registry.defaultTheme, scheme, os);
    ctx.patchState({ scheme: shown === 'light' ? 'dark' : 'light' });
  }

  /** Opens or collapses the sidebar. */
  @Action(NasToggleSidebar)
  toggleSidebar(ctx: StateContext<NasLayoutModel>): void {
    ctx.patchState({ showSideBar: !ctx.getState().showSideBar });
  }

  /** Opens or closes the mobile menu. */
  @Action(NasShowMobileMenu)
  showMobileMenu(ctx: StateContext<NasLayoutModel>, action: NasShowMobileMenu): void {
    ctx.patchState({ showMobileMenu: action.shown });
  }
}

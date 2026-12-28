import { InjectionToken, isSignal, signal, type Provider, type Signal, type Type } from '@angular/core';

// One page or section of the shell's navigation, drawn by the sidebar, the mobile menu and the dock. A row with a page is a link to
// its `route`; one with `children` opens them; one with `href` is a plain link that leaves the application.
//
// `access` is the host's own description of who may reach the page (its type is the host's): the shell never reads it, and the
// config's `canShow` decides.
/** A navigation item: a page, a section or a link to another site. */
export interface NasNavItem<A = unknown> {
  /** The text of the item. */
  readonly label: string;
  /** The page it opens, or null for a section without its own page. */
  readonly route: string | null;
  /** A link to another site. Set `route` to null with it. */
  readonly href?: string;
  /** The icon: an image URL, or what your own `icon` component takes. */
  readonly icon?: string;
  /** The items inside this section. */
  readonly children?: readonly NasNavItem<A>[];
  /** The key of a count in `badges`. */
  readonly badge?: string;
  /** A short label next to the item, such as `new`. */
  readonly tag?: string;
  /** Your own data about who can see the item, for `canShow` to use. */
  readonly access?: A;
  /** Shows the item in the dock on phones. Only for top-level items with a route, up to five. */
  readonly dock?: boolean;
}

/** The color of a group's icon and of the line next to its items. */
export type NasNavTone = 'primary' | 'secondary' | 'accent' | 'info';

/** A group of navigation items. */
export interface NasNavGroup<A = unknown> {
  readonly label: string;
  /** An icon for the group: an image URL, or what your own `icon` component takes. */
  readonly icon?: string;
  /** The color of the icon and of the line next to the items. Images keep their own colors. The default is `primary`. */
  readonly tone?: NasNavTone;
  /** Lets users open and close the group. It starts closed, unless it holds the page the user is on. */
  readonly collapsible?: boolean;
  readonly separator?: boolean;
  readonly items: readonly NasNavItem<A>[];
}

/** A link in the footer. */
export interface NasShellLink {
  readonly label: string;
  readonly href: string;
  /** An icon before the text. */
  readonly icon?: string;
}

/** The color of a count: `warning` if the user should act on it, or `info`. */
export type NasBadgeTone = 'warning' | 'info';

/** The settings of the app shell. */
export interface NasShellConfig<A = unknown> {
  /** The name of your app. */
  readonly appName: string;
  /** The navigation, as a list of groups or a signal. */
  readonly menu: readonly NasNavGroup<A>[] | Signal<readonly NasNavGroup<A>[]>;
  /** The links in the footer. */
  readonly links?: readonly NasShellLink[];
  /** Your logo: an image URL, or what your own `icon` component takes. */
  readonly logo?: string;
  /** Your own icon component, with one input called `icon`. The default shows an image. */
  readonly icon?: Type<unknown>;
  /** A component at the end of the footer. */
  readonly footerEnd?: Type<unknown>;
  /** A signal for each count shown in the menu. */
  readonly badges?: Readonly<Record<string, Signal<number>>>;
  /** The color of each count. The default is `warning`. */
  readonly badgeTones?: Readonly<Record<string, NasBadgeTone>>;
  /** Decides who sees an item. By default, everyone sees everything. */
  canShow?(item: NasNavItem<A>): boolean;
}

/** The token that holds the app shell's settings. Set it with `provideNasShell`. */
export const NAS_SHELL = new InjectionToken<NasShellConfig>('NAS_SHELL');

/** Sets up the app shell. Pass the settings, or a function that returns them. */
export function provideNasShell<A>(config: NasShellConfig<A> | (() => NasShellConfig<A>)): Provider {
  return typeof config === 'function' ? { provide: NAS_SHELL, useFactory: config } : { provide: NAS_SHELL, useValue: config };
}

/** Returns the navigation as a signal. */
export function menuOf<A>(config: NasShellConfig<A>): Signal<readonly NasNavGroup<A>[]> {
  return isSignal(config.menu) ? config.menu : signal(config.menu).asReadonly();
}

/** The default for `canShow`: everyone sees every item. */
export const showEveryItem = (): boolean => true;

/** Whether an item is visible. */
export function showsItem<A>(item: NasNavItem<A>, canShow: (item: NasNavItem<A>) => boolean = showEveryItem): boolean {
  if (!canShow(item)) return false;
  if (item.route !== null || !item.children) return true;
  return item.children.some((child) => showsItem(child, canShow));
}

/** Returns the navigation with only the visible items. */
export function visibleMenu<A>(
  groups: readonly NasNavGroup<A>[],
  canShow: (item: NasNavItem<A>) => boolean = showEveryItem,
): NasNavGroup<A>[] {
  return groups.flatMap((group) => {
    const items = group.items.filter((item) => showsItem(item, canShow));
    return items.length > 0 || group.items.length === 0 ? [{ ...group, items }] : [];
  });
}

/** Whether any item has an icon. Without icons, the sidebar doesn't collapse. */
export function menuHasIcons<A>(groups: readonly NasNavGroup<A>[]): boolean {
  const has = (items: readonly NasNavItem<A>[] | undefined): boolean => !!items?.some((item) => !!item.icon || has(item.children));
  return groups.some((group) => has(group.items));
}

/** How many items fit in the dock. */
export const NAS_DOCK_MAX = 5;

/** Returns the items in the dock. */
export function dockItems<A>(
  groups: readonly NasNavGroup<A>[],
  canShow: (item: NasNavItem<A>) => boolean = showEveryItem,
): NasNavItem<A>[] {
  return visibleMenu(groups, canShow)
    .flatMap((group) => group.items)
    .filter((item) => item.dock === true && item.route !== null)
    .slice(0, NAS_DOCK_MAX);
}

/** Returns a message if too many items are set to show in the dock. */
export function dockOverflow<A>(groups: readonly NasNavGroup<A>[]): string[] {
  const flagged = groups.flatMap((group) => group.items).filter((item) => item.dock === true);
  return flagged.length > NAS_DOCK_MAX
    ? [`${flagged.length} items flagged for the dock (${flagged.map((i) => i.label).join(', ')}); it holds ${NAS_DOCK_MAX}`]
    : [];
}

/** Returns the count for a key, or 0. */
export function badgeCount<A>(config: NasShellConfig<A>, key: string | undefined): number {
  return (key && config.badges?.[key]?.()) || 0;
}

/** Returns the color of a count. */
export function badgeTone<A>(config: NasShellConfig<A>, key: string | undefined): NasBadgeTone {
  return (key && config.badgeTones?.[key]) || 'warning';
}

import { computed, linkedSignal } from '@angular/core';
import type { IsActiveMatchOptions } from '@angular/router';
import { showEveryItem, showsItem, type NasNavItem } from './config';
import { injectPageUrl } from './page-url';

/** How the menu decides which link is the current page. Only the path counts. */
export const NAS_ACTIVE_ROW: IsActiveMatchOptions = {
  paths: 'exact',
  queryParams: 'ignored',
  matrixParams: 'ignored',
  fragment: 'ignored',
};

/** Returns the path of a URL, without its query and fragment. */
export const pathOf = (url: string): string => '/' + url.split(/[?#]/)[0]!.replace(/^\/+/, '');

/** Whether a path is a route's page or below it. */
export function isOnOrUnder(route: string | null, path: string): boolean {
  if (route === null) return false;
  const own = pathOf(route);
  return path === own || (own !== '/' && path.startsWith(own + '/'));
}

/** Returns the sections that contain a path. */
export function openOnPath<A>(
  items: readonly NasNavItem<A>[],
  path: string,
  canShow: (item: NasNavItem<A>) => boolean = showEveryItem,
): NasNavItem<A>[] {
  const opened: NasNavItem<A>[] = [];
  const walk = (item: NasNavItem<A>): boolean => {
    const children = (item.children ?? []).filter((child) => showsItem(child, canShow));
    const under = children.map(walk).some(Boolean);
    const here = isOnOrUnder(item.route, path);
    if (children.length > 0 && (here || under)) opened.push(item);
    return here || under;
  };
  items.filter((item) => showsItem(item, canShow)).forEach(walk);
  return opened;
}

/** Returns the sections with these labels. */
export const sectionsNamed = <A>(items: readonly NasNavItem<A>[], labels: readonly string[]): NasNavItem<A>[] =>
  labels.length === 0
    ? []
    : items.flatMap((item) => [
        ...(item.children?.length && labels.includes(item.label) ? [item] : []),
        ...sectionsNamed(item.children ?? [], labels),
      ]);

/** Which sections of a menu are open. */
export interface NasMenuExpansion<A = unknown> {
  isOpen(item: NasNavItem<A>): boolean;
  toggle(item: NasNavItem<A>): void;
}

// One tree's open sections, a signal keyed by the drawn menu's own item objects. On each navigation the sections on the new path
// open, and what is open stays open until it is closed; the sections named to open start open. Called in an injection context.
/** Keeps track of the open sections of a menu you build yourself. The section of the current page opens on its own. */
export function injectMenuExpansion<A>(
  items: () => readonly NasNavItem<A>[],
  canShow: (item: NasNavItem<A>) => boolean,
  openSections: () => readonly string[],
): NasMenuExpansion<A> {
  const url = injectPageUrl();
  const path = computed(() => pathOf(url()));
  const open = linkedSignal<string, ReadonlySet<NasNavItem<A>>>({
    source: path,
    computation: (now, previous) =>
      new Set([...(previous?.value ?? sectionsNamed(items(), openSections())), ...openOnPath(items(), now, canShow)]),
  });
  return {
    isOpen: (item) => open().has(item),
    toggle: (item) =>
      open.update((was) => {
        const next = new Set(was);
        if (!next.delete(item)) next.add(item);
        return next;
      }),
  };
}

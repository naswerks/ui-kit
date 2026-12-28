/*
 * @naswerks/ui-kit/shell — the shell: the frame, the sidebar, the menu tree, the top bar, the mobile menu and the footer, the
 * navigation's model and the config, and the shell's state behind a port.
 */

export {
  NAS_DOCK_MAX,
  NAS_SHELL,
  badgeCount,
  badgeTone,
  dockItems,
  dockOverflow,
  menuHasIcons,
  menuOf,
  provideNasShell,
  showEveryItem,
  showsItem,
  visibleMenu,
  type NasBadgeTone,
  type NasNavGroup,
  type NasNavItem,
  type NasNavTone,
  type NasShellConfig,
  type NasShellLink,
} from './config';
export { NAS_ACTIVE_ROW, injectMenuExpansion, isOnOrUnder, openOnPath, pathOf, sectionsNamed, type NasMenuExpansion } from './expansion';
export { NAS_SHELL_KEYS, NasShellSignals, NasShellState } from './state';
export { NasShell, type NasShellGround } from './shell';
export { NasSidebar } from './sidebar';
export { NasNavTree, type NasNavTreeForm } from './nav-tree';
export { NasNavbar } from './navbar';
export { NasMobileMenu } from './mobile-menu';
export { NasFooter } from './footer';
export { NasShellIcon } from './icon';

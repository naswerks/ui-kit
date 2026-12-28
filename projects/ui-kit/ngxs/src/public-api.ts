/*
 * @naswerks/ui-kit/ngxs — the NGXS add-on: the layout's state (`nasLayout`) behind the theme's and the shell's ports, its actions,
 * and its storage keys. An application without NGXS uses the signal services and never imports this entry.
 */

export {
  NAS_LAYOUT_DEFAULTS,
  NAS_LAYOUT_STORAGE_KEYS,
  NasLayoutState,
  NasSetScheme,
  NasSetTheme,
  NasShowMobileMenu,
  NasToggleScheme,
  NasToggleSidebar,
  type NasLayoutModel,
} from './layout';
export { provideNgxsLayout } from './provide';

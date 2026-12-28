/*
 * @naswerks/ui-kit/theme — the theme's Angular half, on the engine: the registration (`provideThemes`), the theme's state as a
 * signal service behind a port, the storage port, a region in a theme of its own, and the theme menu.
 */

export { provideThemes } from './provide-themes';
export { NAS_THEMES, engineThemeOf, themeNameOf, type NasPlainTheme, type NasThemeOptions, type NasThemeRegistry } from './registry';
export { NAS_THEME_KEYS, NasThemeSignals, NasThemeState, injectShownScheme, schemeOf, shownSchemeOf } from './state';
export { NAS_OS_DARK_QUERY, NAS_STORAGE_PREFIX, NasStorage, injectOsScheme, readJson } from './storage';
export { NasThemeRegion } from './region';
export { NasThemeMenu } from './theme-menu';

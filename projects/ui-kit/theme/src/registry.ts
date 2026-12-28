import { InjectionToken, isDevMode } from '@angular/core';
import { isEngineTheme, type NasThemeDefinition, type NasThemeId } from '@naswerks/ui-kit/engine';

/** A daisyUI theme to offer in the theme menu. */
export interface NasPlainTheme {
  /** The theme's name in daisyUI, such as `cupcake`. */
  readonly id: string;
  /** The name in the theme menu. */
  readonly name: string;
  /** A short description. */
  readonly tag?: string;
}

/** The options for `provideThemes`. */
export interface NasThemeOptions {
  /** The theme for new users. The first in your list by default. */
  readonly defaultTheme?: NasThemeId;
  /** Returns another theme for a saved theme that no longer exists, or null for the default. */
  readonly resolve?: (saved: string) => NasThemeId | null;
  /** daisyUI themes to offer next to your own. */
  readonly plain?: readonly (string | NasPlainTheme)[];
}

/** The registered themes. */
export interface NasThemeRegistry {
  /** Your own themes, in the order of the theme menu. */
  readonly themes: readonly NasThemeDefinition[];
  /** The daisyUI themes. */
  readonly plain: readonly NasPlainTheme[];
  /** The default theme, or null if there are none. */
  readonly defaultTheme: NasThemeId | null;
  /** Returns the theme for a saved ID, or null. */
  readonly resolve: (saved: string | null) => NasThemeId | null;
}

/** The themes you registered. */
export const NAS_THEMES = new InjectionToken<NasThemeRegistry>('NAS_THEMES', {
  providedIn: 'root',
  factory: () => registryOf([], {}),
});

/** A registration from the themes and options a host passes. */
export function registryOf(themes: readonly NasThemeDefinition[], options: NasThemeOptions): NasThemeRegistry {
  const plain = (options.plain ?? []).map((p): NasPlainTheme => (typeof p === 'string' ? { id: p, name: p } : p));
  if (isDevMode()) {
    for (const t of themes) if (!isEngineTheme(t.id)) throw new Error(`provideThemes: a registered theme's id begins nas-, not ${t.id}`);
    for (const p of plain)
      if (isEngineTheme(p.id)) throw new Error(`provideThemes: a plain daisyUI theme's name never begins nas-: ${p.id}`);
  }
  const known = new Set<string>([...themes.map((t) => t.id), ...plain.map((p) => p.id)]);
  const defaultTheme = options.defaultTheme ?? themes[0]?.id ?? plain[0]?.id ?? null;
  return {
    themes,
    plain,
    defaultTheme,
    resolve: (saved) => {
      if (saved === null || saved === '') return null;
      if (known.has(saved)) return saved;
      const mapped = options.resolve?.(saved) ?? null;
      return mapped !== null && known.has(mapped) ? mapped : null;
    },
  };
}

/** Returns the definition of one of your own themes, or undefined. */
export function engineThemeOf(registry: NasThemeRegistry, id: NasThemeId | null): NasThemeDefinition | undefined {
  return id === null ? undefined : registry.themes.find((t) => t.id === id);
}

/** Returns the display name of a theme. */
export function themeNameOf(registry: NasThemeRegistry, id: NasThemeId): string {
  return engineThemeOf(registry, id)?.name ?? registry.plain.find((p) => p.id === id)?.name ?? id;
}

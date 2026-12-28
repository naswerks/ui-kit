import { DestroyRef, Injectable, computed, inject, signal, type Signal } from '@angular/core';
import { effectiveScheme, NAS_SCHEMES, type NasScheme, type NasThemeId } from '@naswerks/ui-kit/engine';
import { engineThemeOf, NAS_THEMES, type NasThemeRegistry } from './registry';
import { injectOsScheme, NasStorage, readJson } from './storage';

// The keys the theme's choice is kept under, each value JSON as NGXS's storage plugin writes it, so an application that moves
// between the signal state and `@naswerks/ui-kit/ngxs` keeps every saved choice. Once released, they never change; an application
// that shares its origin sets `NAS_STORAGE_PREFIX`, which the browser's storage puts before each.
/** The storage keys of the theme and mode. */
export const NAS_THEME_KEYS = { theme: 'nasLayout.theme', scheme: 'nasLayout.scheme' } as const;

// The theme's state: the theme a person chose (null while they have not, when the default is shown) and the scheme (null while they
// follow the system), with the theme and the scheme on screen. The default is a signal service, `NasThemeSignals`;
// `provideNgxsLayout()` puts the NGXS add-on's store in its place. The page carries what it says through `provideThemes`.
/** Reads and changes the theme and mode. */
@Injectable({ providedIn: 'root', useFactory: () => inject(NasThemeSignals) })
export abstract class NasThemeState {
  /** The theme the user picked, or null. */
  abstract readonly theme: Signal<NasThemeId | null>;
  /** The mode the user picked, or null to follow the system. */
  abstract readonly scheme: Signal<NasScheme | null>;
  /** The theme on screen. */
  abstract readonly shownTheme: Signal<NasThemeId | null>;
  /** The mode on screen. */
  abstract readonly shownScheme: Signal<NasScheme>;
  /** Sets the theme. Pass null for the default. */
  abstract setTheme(theme: NasThemeId | null): void;
  /** Sets the mode. Pass null to follow the system. */
  abstract setScheme(scheme: NasScheme | null): void;
  /** Switches between Light and Dark. */
  abstract toggleScheme(): void;
}

/** Returns the value if it's a valid mode, or null. */
export function schemeOf(value: unknown): NasScheme | null {
  return typeof value === 'string' && (NAS_SCHEMES as readonly string[]).includes(value) ? (value as NasScheme) : null;
}

/** Returns the mode a theme shows for the user's choice and the system setting. */
export function shownSchemeOf(
  registry: NasThemeRegistry,
  theme: NasThemeId | null,
  scheme: NasScheme | null,
  os: 'light' | 'dark',
): NasScheme {
  const picked = scheme ?? os;
  const definition = engineThemeOf(registry, theme);
  return definition ? effectiveScheme(definition, picked) : picked;
}

/** The theme state, kept in signals and local storage. It stays in sync between tabs. */
@Injectable({ providedIn: 'root' })
export class NasThemeSignals extends NasThemeState {
  private readonly storage = inject(NasStorage);
  private readonly registry = inject(NAS_THEMES);
  private readonly os = injectOsScheme();
  private readonly chosen = signal<NasThemeId | null>(this.savedTheme());
  private readonly picked = signal<NasScheme | null>(this.savedScheme());

  /** The theme the user picked, or null. */
  readonly theme = this.chosen.asReadonly();
  /** The mode the user picked, or null to follow the system. */
  readonly scheme = this.picked.asReadonly();
  /** The theme on screen. */
  readonly shownTheme = computed(() => this.chosen() ?? this.registry.defaultTheme);
  /** The mode on screen. */
  readonly shownScheme = computed(() => shownSchemeOf(this.registry, this.shownTheme(), this.picked(), this.os()));

  constructor() {
    super();
    const stops = [
      this.storage.watch?.(NAS_THEME_KEYS.theme, () => this.chosen.set(this.savedTheme())),
      this.storage.watch?.(NAS_THEME_KEYS.scheme, () => this.picked.set(this.savedScheme())),
    ];
    inject(DestroyRef).onDestroy(() => stops.forEach((stop) => stop?.()));
  }

  private savedTheme(): NasThemeId | null {
    const saved = readJson(this.storage, NAS_THEME_KEYS.theme);
    return this.registry.resolve(typeof saved === 'string' ? saved : null);
  }

  private savedScheme(): NasScheme | null {
    return schemeOf(readJson(this.storage, NAS_THEME_KEYS.scheme));
  }

  /** Sets the theme. Pass null for the default. */
  setTheme(theme: NasThemeId | null): void {
    this.chosen.set(theme);
    this.storage.write(NAS_THEME_KEYS.theme, JSON.stringify(theme));
  }

  /** Sets the mode. Pass null to follow the system. */
  setScheme(scheme: NasScheme | null): void {
    this.picked.set(scheme);
    this.storage.write(NAS_THEME_KEYS.scheme, JSON.stringify(scheme));
  }

  /** Switches between Light and Dark. */
  toggleScheme(): void {
    this.setScheme(this.shownScheme() === 'light' ? 'dark' : 'light');
  }
}

/** A signal for the mode on screen. */
export function injectShownScheme(): Signal<NasScheme> {
  return inject(NasThemeState).shownScheme;
}

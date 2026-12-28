import { inject, makeEnvironmentProviders, provideEnvironmentInitializer, type EnvironmentProviders } from '@angular/core';
import type { NasThemeDefinition } from '@naswerks/ui-kit/engine';
import { NasThemeDocument } from './document';
import { NAS_THEMES, registryOf, type NasThemeOptions } from './registry';

// Registers the themes an application offers: engine themes, each written once as roles (its seed in the host's stylesheet, by
// `themeSeedCss`), and plain daisyUI themes beside them. It starts the theme's state on the page: `data-theme` on `<html>`, and
// `data-scheme` for a chosen scheme under an engine theme. The kit registers no theme; its example theme is `NAS_EXAMPLE_THEME`.
/** Sets the themes your users can choose from. Your own themes also need their CSS from `themeSeedCss` in your stylesheet. */
export function provideThemes(themes: readonly NasThemeDefinition[], options: NasThemeOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: NAS_THEMES, useValue: registryOf(themes, options) },
    provideEnvironmentInitializer(() => inject(NasThemeDocument)),
  ]);
}

import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, effect, inject } from '@angular/core';
import { effectiveScheme, themeModes, type NasScheme, type NasThemeDefinition } from '@naswerks/ui-kit/engine';
import { engineThemeOf, NAS_THEMES } from './registry';
import { NasThemeState } from './state';

/**
 * The theme's state on the page, one effect for the application, started by `provideThemes`. It writes `data-theme` on `<html>`
 * always, and `data-scheme` only under an engine theme: under a plain daisyUI theme the theme's own scheme holds, and a saved
 * scheme waits for an engine theme. A chosen scheme is written in the browser alone, as the theme renders it: Darker is written Dark
 * on a theme with no Darker. With no choice the attribute is absent, and the engine's stylesheet paints the system's scheme before
 * any script runs; a theme that does not render both Light and Dark cannot follow the system, so its own scheme is written, on a
 * server too.
 *
 * On `<html>`, so a dialog in the top layer and anything mounted at the body's end stay inside the theme.
 */
@Injectable({ providedIn: 'root' })
export class NasThemeDocument {
  private readonly state = inject(NasThemeState);
  private readonly registry = inject(NAS_THEMES);
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly writing = effect(() => {
    const root = this.doc.documentElement;
    const theme = this.state.shownTheme();
    const chosen = this.browser ? this.state.scheme() : null;
    if (theme === null) root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    const definition = engineThemeOf(this.registry, theme);
    const written = definition ? schemeWritten(definition, chosen) : null;
    if (written) root.setAttribute('data-scheme', written);
    else root.removeAttribute('data-scheme');
  });
}

/** The scheme a page says: the choice as the theme renders it; with no choice, none where the theme can follow the system. */
function schemeWritten(theme: NasThemeDefinition, chosen: NasScheme | null): NasScheme | null {
  if (chosen) return effectiveScheme(theme, chosen);
  const modes = themeModes(theme);
  return modes.includes('light') && modes.includes('dark') ? null : effectiveScheme(theme, 'dark');
}

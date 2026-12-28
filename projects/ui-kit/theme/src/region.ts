import { Directive, computed, inject, input } from '@angular/core';
import { effectiveScheme, isEngineTheme, type NasScheme, type NasThemeId } from '@naswerks/ui-kit/engine';
import { engineThemeOf, NAS_THEMES } from './registry';
import { NasThemeState } from './state';
import { injectOsScheme } from './storage';

/**
 * Uses a different theme for one part of the page.
 *
 * It
 * writes `data-theme` on its element, and `data-scheme` for a scheme under an engine theme, so the engine's stylesheet composes the
 * region's colors and every theme scope computes its own inks. With no scheme, an engine theme's region takes the page's, or, where
 * its theme lacks that one, the scheme its theme renders for it.
 */
@Directive({
  selector: '[nasThemeRegion]',
  host: { '[attr.data-theme]': 'nasThemeRegion()', '[attr.data-scheme]': 'written()' },
})
export class NasThemeRegion {
  /** The ID of the theme. */
  readonly nasThemeRegion = input.required<NasThemeId>();
  /** The mode, or null to use the page's. @default null */
  readonly scheme = input<NasScheme | null>(null);

  private readonly registry = inject(NAS_THEMES);
  private readonly page = inject(NasThemeState);
  private readonly os = injectOsScheme();
  /** The scheme around the region, which it draws in with none of its own: the page's, or the system's under a plain theme. */
  private readonly around = computed(() => (engineThemeOf(this.registry, this.page.shownTheme()) ? this.page.shownScheme() : this.os()));
  protected readonly written = computed(() => {
    const theme = this.nasThemeRegion();
    const scheme = this.scheme();
    if (!isEngineTheme(theme)) return null;
    const definition = engineThemeOf(this.registry, theme);
    if (scheme) return definition ? effectiveScheme(definition, scheme) : scheme;
    const drawn = definition ? effectiveScheme(definition, this.around()) : null;
    return drawn === this.around() ? null : drawn;
  });
}

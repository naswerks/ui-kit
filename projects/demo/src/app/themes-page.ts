import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasThemeRegion } from '@naswerks/ui-kit/theme';

/**
 * The theme's scopes, where a browser measures what the stylesheets compute: each role's text in Tailwind's own `text-{role}`,
 * which the engine's sheet paints with the role's ink on any theme; a native date input, drawn in the theme's color scheme; and
 * two regions on a theme of their own inside the page.
 */
@Component({
  selector: 'demo-themes-page',
  imports: [NasThemeRegion],
  templateUrl: './themes-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemesPage {
  protected readonly roles = ['primary', 'secondary', 'accent', 'info', 'success', 'warning', 'error'] as const;
}

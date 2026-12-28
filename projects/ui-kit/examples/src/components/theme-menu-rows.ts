import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasThemeMenu } from '@naswerks/ui-kit/theme';

/**
 * A theme menu.
 *
 * The themes come from the application's config: `provideThemes([NAS_EXAMPLE_THEME], { plain: ['light',
 * 'dark'] })`.
 */
@Component({
  selector: 'nas-example-theme-menu-rows',
  imports: [NasThemeMenu],
  templateUrl: './theme-menu-rows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleThemeMenuRows {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasThemeRegion } from '@naswerks/ui-kit/theme';

/** The same card in two themes. */
@Component({
  selector: 'nas-example-theme-region-dark',
  imports: [NasThemeRegion],
  templateUrl: './theme-region-dark.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleThemeRegionDark {}

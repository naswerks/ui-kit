import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTooltip } from '@naswerks/ui-kit';

/** A badge with a tooltip. */
@Component({
  selector: 'nas-example-tooltip-badge',
  imports: [NasTooltip],
  templateUrl: './tooltip-badge.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTooltipBadge {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasPopover } from '@naswerks/ui-kit/forms/popover';

/** A button that opens a card. */
@Component({
  selector: 'nas-example-popover-card',
  imports: [NasPopover],
  templateUrl: './popover-card.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExamplePopoverCard {}

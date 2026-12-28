import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasAutoClose } from '@naswerks/ui-kit';

/** A details menu that closes when you click outside it. */
@Component({
  selector: 'nas-example-details-menu',
  imports: [NasAutoClose],
  templateUrl: './details-menu.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleDetailsMenu {}

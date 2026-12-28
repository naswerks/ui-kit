import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasIdentityBand } from '@naswerks/ui-kit';

/** An order's pane, led by its band: the order's name and state, how many lines it has, and its act. */
@Component({
  selector: 'nas-example-identity-band-order',
  imports: [NasIdentityBand],
  templateUrl: './identity-band-order.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleIdentityBandOrder {
  protected readonly held = signal(false);
}

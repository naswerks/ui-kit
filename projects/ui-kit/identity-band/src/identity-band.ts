import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NasTestId } from '@naswerks/ui-kit/core';

/**
 * A bar that shows which item you're looking at.
 *
 * Three places, projected:
 * the name (`[band-name]`), the figures (`[band-figures]`) and the acts (`[band-actions]`). A dialog that shows a record leads
 * with the record view's own band (`nas-record-view`), not this.
 */
@Component({
  selector: 'nas-identity-band',
  imports: [NasTestId],
  templateUrl: './identity-band.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // A block, so the band spans its pane in any parent, not only a flex column.
  host: { class: 'block' },
})
export class NasIdentityBand {
  /** The `data-part` of the bar. @default null */
  readonly part = input<string | null>(null);
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);
}

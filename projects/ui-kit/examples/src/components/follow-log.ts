import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasFollowBottom } from '@naswerks/ui-kit';

/** A log that keeps scrolling to the newest line. */
@Component({
  selector: 'nas-example-follow-log',
  imports: [NasFollowBottom],
  templateUrl: './follow-log.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleFollowLog {
  protected readonly lines = ['Build started', 'Installing packages', 'Compiling', 'Running the checks', 'Packing'];
}

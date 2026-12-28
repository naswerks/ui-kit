import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasAlertBanner } from '@naswerks/ui-kit';

/** An alert with details and a button. */
@Component({
  selector: 'nas-example-alert-details',
  imports: [NasAlertBanner],
  templateUrl: './alert-details.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleAlertDetails {
  protected readonly message = signal<string | null>('Two rows were not imported.');
}

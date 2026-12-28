import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasAlertBanner, type NasAlertKind } from '@naswerks/ui-kit';

/** Every kind of banner with its words, details, a retry and a close mark: what the contrast script reads in each theme. */
@Component({
  selector: 'demo-alerts-lab',
  imports: [NasAlertBanner],
  templateUrl: './alerts-lab.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertsLab {
  protected readonly kinds: readonly NasAlertKind[] = ['error', 'warning', 'info', 'success'];
}

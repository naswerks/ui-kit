import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasDashboardFrame } from '@naswerks/ui-kit/layouts';

/** A dashboard: its title and a filter, and cards that wrap to as many columns as fit. */
@Component({
  selector: 'nas-example-dashboard-frame-today',
  imports: [NasDashboardFrame],
  templateUrl: './dashboard-frame-today.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleDashboardFrameToday {
  protected readonly cards = [
    { title: 'Orders', value: '412' },
    { title: 'Returns', value: '9' },
    { title: 'New customers', value: '37' },
    { title: 'Open tickets', value: '14' },
  ];
}

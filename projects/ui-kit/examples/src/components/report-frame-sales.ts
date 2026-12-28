import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasReportFrame } from '@naswerks/ui-kit/layouts';

/** A sales report: Back, the title and Export; its filters; the table; totals beside it. */
@Component({
  selector: 'nas-example-report-frame-sales',
  imports: [NasReportFrame],
  templateUrl: './report-frame-sales.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleReportFrameSales {
  protected readonly rows = [
    { region: 'North', orders: 412, total: '18,240' },
    { region: 'South', orders: 296, total: '12,905' },
    { region: 'West', orders: 188, total: '8,770' },
  ];
}

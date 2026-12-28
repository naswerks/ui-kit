import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasReportFrame } from '@naswerks/ui-kit/layouts';

/** A report whose side column is taller than a phone's screen, beside a body of forty rows. */
@Component({
  selector: 'demo-shell-lab-report',
  imports: [NasReportFrame],
  templateUrl: './shell-lab-report.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block h-full' },
})
export class ShellLabReport {
  protected readonly rows = Array.from({ length: 40 }, (_, i) => i + 1);
}

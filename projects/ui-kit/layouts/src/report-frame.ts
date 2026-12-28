import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { NasPageHeader, type NasBreadcrumb } from '@naswerks/ui-kit/page-header';

// A report's frame: the page header (its title, its trail and Back, its acts: `[frame-actions]`, Export among them), the filters
// (`[frame-filters]`), the body for the report's table, filling the height and scrolling inside, and a side column (`[frame-side]`)
// beside the body on a wide screen and below it on a phone, for totals or a row's details.
/** A page layout for a report, with filters, a table and a side column. */
@Component({
  selector: 'nas-report-frame',
  imports: [NasPageHeader],
  templateUrl: './report-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0 flex-col gap-3' },
})
export class NasReportFrame {
  /** The title. */
  readonly heading = input.required<string>();
  /** The breadcrumbs. @default [] */
  readonly breadcrumbs = input<readonly NasBreadcrumb[]>([]);
  /** Shows a button back to the last breadcrumb with a route. @default false */
  readonly back = input(false, { transform: booleanAttribute });
  /** The test ID of the header. @default null */
  readonly testId = input<string | null>(null);
}

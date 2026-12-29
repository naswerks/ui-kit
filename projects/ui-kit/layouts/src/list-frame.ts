import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { NasPageHeader, type NasBreadcrumb } from '@naswerks/ui-kit/page-header';

/**
 * A page layout for a list or table.
 *
 * A host's page registration passes it the title and the trail. The list scrolls between what stands above it (the toolbar and the
 * selection bar) and the footer under it, which stay in view.
 */
@Component({
  selector: 'nas-list-frame',
  imports: [NasPageHeader],
  templateUrl: './list-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0 flex-col gap-3' },
})
export class NasListFrame {
  /** The title. */
  readonly heading = input.required<string>();
  /** The breadcrumbs. @default [] */
  readonly breadcrumbs = input<readonly NasBreadcrumb[]>([]);
  /** Shows a button back to the last breadcrumb with a route. @default false */
  readonly back = input(false, { transform: booleanAttribute });
  /** The test ID of the header. @default null */
  readonly testId = input<string | null>(null);
}

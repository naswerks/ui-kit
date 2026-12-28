import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { NasPageHeader, type NasBreadcrumb } from '@naswerks/ui-kit/page-header';

/**
 * A page layout for settings.
 *
 * A host's page registration passes it the title and the trail.
 */
@Component({
  selector: 'nas-settings-frame',
  imports: [NasPageHeader],
  templateUrl: './settings-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0 flex-col gap-3' },
})
export class NasSettingsFrame {
  /** The title. */
  readonly heading = input.required<string>();
  /** The breadcrumbs. @default [] */
  readonly breadcrumbs = input<readonly NasBreadcrumb[]>([]);
  /** Shows a button back to the last breadcrumb with a route. @default true */
  readonly back = input(true, { transform: booleanAttribute });
  /** The test ID of the header. @default null */
  readonly testId = input<string | null>(null);
}

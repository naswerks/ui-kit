import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasAriaIds, NasTestId } from '@naswerks/ui-kit';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasDashboardFrame, NasEditorFrame, NasReportFrame, NasWizardFrame } from '@naswerks/ui-kit/layouts';

/** The one picker only a lazy page mounts, which must stay out of the first load; and the page frames, one of each. */
@Component({
  selector: 'app-lazy-page',
  imports: [NasAriaIds, NasTestId, NasMultiSelect, NasReportFrame, NasEditorFrame, NasDashboardFrame, NasWizardFrame],
  templateUrl: './lazy-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LazyPage {
  protected readonly options: NasOption<string>[] = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
  ];
  protected readonly picked = signal<readonly string[]>(['north']);
}

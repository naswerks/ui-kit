import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasSidePanel } from '@naswerks/ui-kit';

/** A filter panel, modal or next to the page. */
@Component({
  selector: 'nas-example-side-panel-filters',
  imports: [NasSidePanel],
  templateUrl: './side-panel-filters.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleSidePanelFilters {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasPageHeader } from '@naswerks/ui-kit';

/** A page header with buttons that move into a More menu on phones. */
@Component({
  selector: 'nas-example-page-header-actions',
  imports: [NasPageHeader],
  templateUrl: './page-header-actions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExamplePageHeaderActions {}

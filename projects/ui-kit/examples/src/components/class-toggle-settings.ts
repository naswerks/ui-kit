import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's toggle on native checkboxes that say they are switches. */
@Component({
  selector: 'nas-example-class-toggle-settings',
  templateUrl: './class-toggle-settings.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassToggleSettings {}

import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's checkbox on native inputs: ticked, not ticked, partly ticked and disabled, each inside its label. */
@Component({
  selector: 'nas-example-class-checkbox-states',
  templateUrl: './class-checkbox-states.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassCheckboxStates {}

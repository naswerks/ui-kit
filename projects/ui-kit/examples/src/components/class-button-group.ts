import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

/** daisyUI buttons joined into a group. The selected one has a color and `aria-pressed`. */
@Component({
  selector: 'nas-example-class-button-group',
  templateUrl: './class-button-group.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassButtonGroup {
  protected readonly ranges = ['Day', 'Week', 'Month'];
  protected readonly range = signal('Week');
}

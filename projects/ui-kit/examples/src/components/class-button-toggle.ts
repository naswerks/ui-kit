import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

/** A daisyUI button that is on or off. `aria-pressed` says which. */
@Component({
  selector: 'nas-example-class-button-toggle',
  templateUrl: './class-button-toggle.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassButtonToggle {
  protected readonly watching = signal(false);
}

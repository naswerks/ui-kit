import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** An icon that shows the first letter of its name. */
@Component({
  selector: 'nas-example-letter-icon',
  templateUrl: './letter-icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block size-full' },
})
export class NasExampleLetterIcon {
  /** The name of the icon. */
  readonly icon = input.required<string>();
}

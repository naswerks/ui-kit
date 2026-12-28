import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The default icon, which shows an image.
 *
 * Decorative: the row or the
 * control around it carries the name. A host with an icon library of its own gives the shell its component instead
 * (`NasShellConfig.icon`), which takes the same one input.
 */
@Component({
  selector: 'nas-shell-icon',
  templateUrl: './icon.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block size-full' },
})
export class NasShellIcon {
  /** The URL of the image. */
  readonly icon = input.required<string>();
}

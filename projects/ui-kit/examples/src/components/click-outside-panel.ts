import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasClickOutside } from '@naswerks/ui-kit';

/** A panel that closes when you click outside it. */
@Component({
  selector: 'nas-example-click-outside-panel',
  imports: [NasClickOutside],
  templateUrl: './click-outside-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'open.set(false)' },
})
export class NasExampleClickOutsidePanel {
  protected readonly open = signal(false);
}

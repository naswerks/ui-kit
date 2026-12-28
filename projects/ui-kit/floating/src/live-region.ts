import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * An invisible element that reads messages to screen readers.
 *
 * A
 * region announces only what changes after it is on the page, so a dialog carries its own from its first render: the kit's dialog
 * and side panel draw one, and a host's own `<dialog>` may hold one too (the kit adds one to a host's open modal dialog that has
 * none). A toast shown while a modal dialog is open is said through that dialog's region, never through a region moved into it.
 */
@Component({
  selector: 'nas-live-region',
  templateUrl: './live-region.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', 'data-part': 'live-region' },
})
export class NasLiveRegion {}

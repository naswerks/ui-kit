import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasListFrame } from '@naswerks/ui-kit/layouts';

/** A list page that is reached from another page: its back button is a link to that page. */
@Component({
  selector: 'nas-example-list-frame-back',
  imports: [NasListFrame],
  templateUrl: './list-frame-back.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleListFrameBack {
  protected readonly trail = [{ label: 'Settings', route: '/settings' }];
  protected readonly users = ['Ada Moreno', 'Ben Okafor', 'Chloe Lindqvist'];
}

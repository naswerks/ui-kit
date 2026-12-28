import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's `file-input` on a native file input, named by its label. */
@Component({
  selector: 'nas-example-class-file-input',
  templateUrl: './class-file-input.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassFileInput {}

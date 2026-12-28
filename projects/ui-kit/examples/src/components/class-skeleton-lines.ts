import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's `skeleton` in place of two lines of text, with a status for screen readers. */
@Component({
  selector: 'nas-example-class-skeleton-lines',
  templateUrl: './class-skeleton-lines.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassSkeletonLines {}

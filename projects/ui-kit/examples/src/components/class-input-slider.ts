import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's `range` on a native range input, named by its label. */
@Component({
  selector: 'nas-example-class-input-slider',
  templateUrl: './class-input-slider.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassInputSlider {}

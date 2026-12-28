import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A text input, a textarea and a select. */
@Component({
  selector: 'nas-example-class-input-family',
  templateUrl: './class-input-family.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassInputFamily {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGrow } from '@naswerks/ui-kit';

/** An answer with room from the start: six lines at rest, growing to twelve. */
@Component({
  selector: 'nas-example-grow-answer',
  imports: [NasGrow],
  templateUrl: './grow-answer.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGrowAnswer {}

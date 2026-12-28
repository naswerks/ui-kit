import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGrow } from '@naswerks/ui-kit';

/** A note that grows as you type, up to five lines, then scrolls. */
@Component({
  selector: 'nas-example-grow-notes',
  imports: [NasGrow],
  templateUrl: './grow-notes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGrowNotes {}

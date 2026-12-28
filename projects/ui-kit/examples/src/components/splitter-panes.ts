import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasSplitter } from '@naswerks/ui-kit';

/** A list and its details side by side; drag the separator or move it with the arrows, and the share is kept. */
@Component({
  selector: 'nas-example-splitter-panes',
  imports: [NasSplitter],
  templateUrl: './splitter-panes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleSplitterPanes {
  protected readonly items = ['Invoice 1042', 'Invoice 1043', 'Invoice 1044', 'Invoice 1045'];
}

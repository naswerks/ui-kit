import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasSplitter, type NasSplitterPreset } from '@naswerks/ui-kit';

/** A divider with three sizes by name: a click on it, with no drag, opens a menu of them and of one step each way. */
@Component({
  selector: 'nas-example-splitter-presets',
  imports: [NasSplitter],
  templateUrl: './splitter-presets.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleSplitterPresets {
  protected readonly sizes: readonly NasSplitterPreset[] = [
    { label: 'Narrow', size: 25 },
    { label: 'Standard', size: 40 },
    { label: 'Wide', size: 60 },
  ];
}

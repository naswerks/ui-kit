import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasSidePanel, type NasSidePanelPreset } from '@naswerks/ui-kit';

/** A panel users resize: by dragging its inner edge, with the arrow keys, or from the menu a click on the edge opens. */
@Component({
  selector: 'nas-example-side-panel-resizable',
  imports: [NasSidePanel],
  templateUrl: './side-panel-resizable.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleSidePanelResizable {
  protected readonly widths: readonly NasSidePanelPreset[] = [
    { label: 'Narrow', width: 320 },
    { label: 'Standard', width: 448 },
    { label: 'Wide', width: 640 },
  ];
  protected readonly width = signal<number | null>(null);
}

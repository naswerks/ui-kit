import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasSidePanel, NasSplitter, injectMinWidth, type NasSplitterPreset } from '@naswerks/ui-kit';

/** A panel beside the page: a button shows and hides it, the divider sets its width, and on a narrow screen it opens over the page. */
@Component({
  selector: 'nas-example-guide-recipes-panel',
  imports: [NasSidePanel, NasSplitter, NgTemplateOutlet],
  templateUrl: './guide-recipes-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideRecipesPanel {
  protected readonly wide = injectMinWidth('md');
  protected readonly shown = signal(true);
  protected readonly sizes: readonly NasSplitterPreset[] = [
    { label: 'Narrow', size: 25 },
    { label: 'Standard', size: 35 },
    { label: 'Wide', size: 50 },
  ];

  protected toggle(sheet: NasSidePanel): void {
    if (this.wide()) this.shown.update((shown) => !shown);
    else sheet.show();
  }
}

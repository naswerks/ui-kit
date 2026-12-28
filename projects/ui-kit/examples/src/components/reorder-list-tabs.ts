import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTabs, type NasTab } from '@naswerks/ui-kit';
import { NasReorderTabs, type NasTabMoved } from '@naswerks/ui-kit/lists/reorder';

/** Tabs a person puts in order: a drag along the row, or Alt with Shift and an arrow on the focused tab. */
@Component({
  selector: 'nas-example-reorder-list-tabs',
  imports: [NasReorderTabs, NasTabs],
  templateUrl: './reorder-list-tabs.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleReorderListTabs {
  protected readonly tabs = signal<readonly NasTab[]>([
    { id: 'budget', label: 'Budget' },
    { id: 'roadmap', label: 'Roadmap' },
    { id: 'pricing', label: 'Pricing' },
    { id: 'hiring', label: 'Hiring plan' },
  ]);
  protected readonly open = signal<string | null>('budget');

  protected onMoved(move: NasTabMoved): void {
    const next = [...this.tabs()];
    const [tab] = next.splice(move.from, 1);
    next.splice(move.to, 0, tab!);
    this.tabs.set(next);
  }
}

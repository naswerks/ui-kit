import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTabs, type NasTab } from '@naswerks/ui-kit';

/** More open documents than the row holds, wrapped onto a second line: every tab in sight and no scroll button. */
@Component({
  selector: 'nas-example-tabs-wrap',
  imports: [NasTabs],
  templateUrl: './tabs-wrap.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTabsWrap {
  protected readonly tabs: readonly NasTab[] = ['Budget', 'Roadmap', 'Hiring plan', 'Release notes', 'Design review', 'Support rota'].map(
    (label) => ({ id: label.toLowerCase().replace(/\s+/g, '-'), label }),
  );
  protected readonly open = signal<string | null>('budget');
}

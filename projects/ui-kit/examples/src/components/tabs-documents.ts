import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTabEnd, NasTabs, type NasTab } from '@naswerks/ui-kit';

/** More open documents than the row holds: the row scrolls, a button at each end; a close mark beside each tab, never inside it. */
@Component({
  selector: 'nas-example-tabs-documents',
  imports: [NasTabEnd, NasTabs],
  templateUrl: './tabs-documents.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTabsDocuments {
  protected readonly tabs = signal<readonly NasTab[]>(
    ['Budget', 'Roadmap', 'Hiring plan', 'Release notes', 'Design review', 'Support rota', 'Quarterly goals', 'Pricing'].map((label) => ({
      id: label.toLowerCase().replace(/\s+/g, '-'),
      label,
    })),
  );
  protected readonly open = signal<string | null>('budget');

  protected close(id: string): void {
    const tabs = this.tabs();
    const at = tabs.findIndex((tab) => tab.id === id);
    const rest = tabs.filter((tab) => tab.id !== id);
    this.tabs.set(rest);
    if (this.open() === id) this.open.set(rest[Math.min(at, rest.length - 1)]?.id ?? null);
  }

  /** Delete on a tab closes it: the keyboard's way to the mark a pointer presses. */
  protected onKeydown(event: KeyboardEvent): void {
    const id = (event.target as HTMLElement).getAttribute('data-tab');
    if (event.key === 'Delete' && id) this.close(id);
  }
}

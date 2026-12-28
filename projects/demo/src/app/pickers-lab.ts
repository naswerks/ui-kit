import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import type { NasMenuItem, NasOption, NasSuggest } from '@naswerks/ui-kit/forms/common';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import { NasContextMenu, NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

const COUNTRIES = ['Austria', 'Belgium', 'Canada', 'Denmark', 'Estonia', 'Finland', 'Greece', 'Hungary', 'Ireland', 'Japan', 'Kenya'];

/**
 * What the pickers and the menu do that only a browser shows: links opened by a press, a key and a modified press; a right-click menu
 * inside another host, and around a control with a tooltip; a list's width while a search narrows it; and a list that could not be
 * loaded, by `suggest` and by the page itself.
 */
@Component({
  selector: 'demo-pickers-lab',
  imports: [NasCombobox, NasContextMenu, NasMenu, NasMultiSelect, NasSelect, NasTooltip],
  templateUrl: './pickers-lab.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PickersLab {
  protected readonly said = signal('');
  protected readonly found = signal<string | null>(null);
  protected readonly wrap = signal(false);
  protected readonly links: readonly NasMenuItem[] = [
    { id: 'rename', label: 'Rename', separator: true },
    { id: 'page', label: 'The select page', group: 'Pages', route: '/select?from=menu' },
    { id: 'address', label: 'The menu page', group: 'Pages', href: '/menu?from=menu' },
  ];
  protected readonly choices = computed((): readonly NasMenuItem[] => [
    { id: 'wrap', label: 'Wrap lines', mark: 'checkbox', checked: this.wrap() },
    { id: 'more', label: 'More', items: [{ id: 'grid', label: 'Grid', group: 'Show' }] },
  ]);
  protected readonly board: readonly NasMenuItem[] = [{ id: 'board-open', label: 'Open the board' }];
  protected readonly card: readonly NasMenuItem[] = [{ id: 'card-open', label: 'Open the card' }];
  protected readonly short: readonly NasOption<string>[] = ['On', 'Off'].map((word) => ({ value: word, label: word }));
  protected readonly long: readonly NasOption<string>[] = [
    ...COUNTRIES.map((country) => ({ value: country, label: country })),
    { value: 'all', label: 'Every country the warehouse sends to, at any season of the year' },
  ];

  private asked = 0;
  protected readonly failsOnce: NasSuggest = () =>
    this.asked++ === 0 ? Promise.reject(new Error('offline')) : Promise.resolve(this.short);
  protected readonly failsAlways: NasSuggest = () => Promise.reject(new Error('offline'));

  /** What the page itself loads: one team it always offers, and the rest, which fail to arrive the first time. */
  protected readonly teams = signal<readonly NasOption<string>[]>([{ value: 'all', label: 'Every team' }]);
  protected readonly loading = signal(false);
  protected readonly failed = signal(true);

  protected load(): void {
    this.failed.set(false);
    this.loading.set(true);
    setTimeout(() => {
      this.teams.update((teams) => [...teams, { value: 'design', label: 'Design' }, { value: 'legal', label: 'Legal' }]);
      this.loading.set(false);
    }, 200);
  }

  protected choose(id: string): void {
    this.said.set(id);
    if (id === 'wrap') this.wrap.update((on) => !on);
  }
}

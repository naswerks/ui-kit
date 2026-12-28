import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';

/** A view's menu: a checkbox, two radios under their heading, and a link to a page. The state is the page's own. */
@Component({
  selector: 'nas-example-menu-choices',
  imports: [NasMenu],
  templateUrl: './menu-choices.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleMenuChoices {
  protected readonly archived = signal(false);
  protected readonly order = signal('newest');
  protected readonly items = computed((): readonly NasMenuItem[] => [
    { id: 'archived', label: 'Show archived', mark: 'checkbox', checked: this.archived(), separator: true },
    { id: 'newest', label: 'Newest first', group: 'Order', mark: 'radio', checked: this.order() === 'newest' },
    { id: 'name', label: 'By name', group: 'Order', mark: 'radio', checked: this.order() === 'name', separator: true },
    { id: 'settings', label: 'View settings', route: '/menu', icon: 'next' },
  ]);

  protected choose(id: string): void {
    if (id === 'archived') this.archived.update((shown) => !shown);
    else if (id === 'newest' || id === 'name') this.order.set(id);
  }
}

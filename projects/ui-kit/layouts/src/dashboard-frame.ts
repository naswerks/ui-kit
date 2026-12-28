import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import { NasPageHeader, type NasBreadcrumb } from '@naswerks/ui-kit/page-header';

// A dashboard's frame: the page header (its title, its trail and Back, its acts: `[frame-actions]`), the filters
// (`[frame-filters]`), and the cards, each a projected element, in a grid that wraps them to as many columns as fit, each column at
// least `cardWidth` wide, one column on a phone.
/** A page layout for a dashboard of cards. */
@Component({
  selector: 'nas-dashboard-frame',
  imports: [NasPageHeader],
  templateUrl: './dashboard-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0 flex-col gap-3' },
})
export class NasDashboardFrame {
  /** The title. */
  readonly heading = input.required<string>();
  /** The breadcrumbs. @default [] */
  readonly breadcrumbs = input<readonly NasBreadcrumb[]>([]);
  /** Shows a button back to the last breadcrumb with a route. @default false */
  readonly back = input(false, { transform: booleanAttribute });
  /** The smallest width of a card. @default '18rem' */
  readonly cardWidth = input<string>('18rem');
  /** The test ID of the header. @default null */
  readonly testId = input<string | null>(null);

  /** The columns for a width of the host's own. The default's are a class, so a server render writes no style attribute for them. */
  protected readonly ownColumns = computed(() =>
    this.cardWidth() === '18rem' ? null : `repeat(auto-fill, minmax(min(100%, ${this.cardWidth()}), 1fr))`,
  );
}

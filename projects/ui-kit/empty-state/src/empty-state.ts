import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input, output } from '@angular/core';
import { NasTestId, testIdOf } from '@naswerks/ui-kit/core';
import type { NasHeadingLevel } from '@naswerks/ui-kit/modal-band';

/**
 * A message for when there is no data yet.
 *
 * `framed` (the default) draws it as its own card; a
 * use that already sits in a card sets `[framed]="false"` and keeps the padding and the centring without a second frame. A block
 * of its own.
 */
@Component({
  selector: 'nas-empty-state',
  templateUrl: './empty-state.html',
  imports: [NgTemplateOutlet, NasTestId],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasEmptyState {
  /** A character to use as the icon. @default null */
  readonly icon = input<string | null>(null);
  /** The heading. */
  readonly heading = input.required<string>();
  /** A line of text under the heading. @default null */
  readonly description = input<string | null>(null);
  /** The text of the button. There's no button without it. @default null */
  readonly actionLabel = input<string | null>(null);
  /** Shows a border and background. Set it to false inside a card. @default true */
  readonly framed = input(true, { transform: booleanAttribute });
  /** The heading level. @default 3 */
  readonly level = input<NasHeadingLevel>(3);
  /** The test ID of the button. The heading is `{id}-title`. @default null */
  readonly testId = input<string | null>(null);
  /** The user clicked the button. */
  readonly action = output<void>();

  protected readonly boxClass = computed(() => (this.framed() ? 'card card-border bg-base-100 p-8 text-center' : 'p-8 text-center'));
  protected readonly headingClass = 'text-xl font-semibold';
  protected readonly titleId = computed(() => testIdOf(this.testId(), 'title'));
}

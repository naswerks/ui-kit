import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NasGlyph, NasTestId } from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/**
 * A small help button that shows extra information when clicked.
 *
 * A tooltip on
 * something that takes no focus is for words the page already shows; a fact a keyboard or a screen reader must reach rides this.
 *
 * Named by `label` (what the fact is about); a screen reader has the words as the button's description at rest, and
 * `aria-expanded` says when the bubble is open.
 */
@Component({
  selector: 'nas-tooltip-button',
  templateUrl: './tooltip-button.html',
  imports: [NasGlyph, NasTestId, NasTooltip],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
})
export class NasTooltipButton {
  /** The information to show. */
  readonly text = input.required<string>();
  /** The button's label, such as "About the time limit". */
  readonly label = input.required<string>();
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);
}

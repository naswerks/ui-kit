import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NasGlyph, NasTestId, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/**
 * An icon for a table cell with a problem. The message shows on hover.
 *
 * The same mark in every cell that has one, so an error reads one way everywhere.
 */
@Component({
  selector: 'nas-cell-error',
  imports: [NasGlyph, NasTestId, NasTooltip],
  templateUrl: './cell-error.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex align-middle' },
})
export class NasCellError {
  /** The message. */
  readonly message = input.required<string>();
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);

  private readonly words = injectWords('table', { cellError: 'Error' });
  protected readonly name = computed(() => this.message().trim() || this.words.cellError);
}

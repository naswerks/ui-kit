import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NasTestId, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';
import { ɵisAbsent as isAbsent, NasValue, type NasValueKind } from '@naswerks/ui-kit/value';

/** A label and its value. An empty value shows a dash. */
export interface NasDetailItem {
  readonly label: string;
  readonly value: string | number | null | undefined;
  /** Uses a monospace font, for IDs and keys. */
  readonly mono?: boolean;
  /** A tooltip with the full value or an explanation. */
  readonly title?: string | null;
  /** The format of the value. See `nas-value`. */
  readonly kind?: NasValueKind;
  /** The unit of a count. */
  readonly unit?: string | null;
}

/**
 * The details of a record, as labels and values.
 *
 * Rows the caller shapes itself (a link, a badge) are projected after the
 * items as `<div class="col-span-2 grid grid-cols-subgrid ...">` pairs, the same row shape. In a container narrower than `@sm`
 * the list stacks every row, the projected ones too, so each label sits over its value.
 */
@Component({
  selector: 'nas-detail-list',
  // The container its rows ask their width of: a part that can sit in a pane sizes by its container, never the screen.
  host: { class: '@container block' },
  imports: [NasTestId, NasTooltip, NasValue],
  templateUrl: './detail-list.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasDetailList {
  /** The labels and values. @default [] */
  readonly items = input<readonly NasDetailItem[]>([]);
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);

  protected readonly isAbsent = isAbsent;
  protected readonly absent = injectWords('value', { absent: '—' }).absent;
}

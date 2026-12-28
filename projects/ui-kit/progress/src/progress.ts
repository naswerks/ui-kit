import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NasTestId } from '@naswerks/ui-kit/core';

/** The color of a progress bar. */
export type NasProgressKind = 'primary' | 'success' | 'warning' | 'error';

/** The bar's classes by kind: whole literals, so the stylesheet build sees every one. */
const KIND_CLASS: Readonly<Record<NasProgressKind, string>> = {
  primary: 'progress progress-primary w-full',
  success: 'progress progress-success w-full',
  warning: 'progress progress-warning w-full',
  error: 'progress progress-error w-full',
};

/**
 * A progress bar with a label.
 *
 * A block of its own, as wide as its place.
 */
@Component({
  selector: 'nas-progress',
  imports: [NasTestId],
  templateUrl: './progress.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasProgress {
  /** What is loading, for screen readers. */
  readonly label = input.required<string>();
  /** The progress, or null if it's unknown. @default null */
  readonly value = input<number | null>(null);
  /** The value when it's done. @default 100 */
  readonly max = input<number>(100);
  /** The color of the bar. @default 'primary' */
  readonly kind = input<NasProgressKind>('primary');
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);

  protected readonly barClass = computed(() => KIND_CLASS[this.kind()]);
  /** The value as the bar takes it: within 0 and `max`. */
  protected readonly shown = computed(() => {
    const value = this.value();
    return value === null ? null : Math.min(this.max(), Math.max(0, value));
  });
}

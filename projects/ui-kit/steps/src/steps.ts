import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NasGlyph, NasTestId, testIdKey, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';

/** The state of a step: done, the current one, not reached yet, blocked or failed. */
export type NasStepState = 'done' | 'current' | 'upcoming' | 'blocked' | 'failed';

/** A step, with a label, a state and an optional reason. */
export interface NasStep {
  readonly id: string;
  readonly label: string;
  readonly state: NasStepState;
  /** Why the step is blocked or failed. It only shows in those two states. */
  readonly reason?: string | null;
}

/** By orientation, the classes of the list and of a label: classes alone, so a page drawn on a server is right on a phone. */
const LIST_CLASS = { horizontal: 'steps-horizontal', vertical: 'steps-vertical', responsive: 'steps-horizontal max-md:steps-vertical' };
const LABEL_CLASS = { horizontal: '', vertical: 'text-start', responsive: 'max-md:text-start' };

/**
 * Shows progress through a process with several steps.
 *
 * An ordered list, never pressable (Back and Next move
 * a wizard; a record moves by its own acts): each step shows its state in color and a mark and says it in words too, the current one
 * is `aria-current="step"`, and a blocked or failed step shows its reason under its label. Labels wrap, so a long one is read whole.
 * Across the page by default, down it (`vertical`), or down it on a phone and across from `md` (`responsive`).
 */
@Component({
  selector: 'nas-steps',
  imports: [NasGlyph, NasTestId],
  templateUrl: './steps.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasSteps {
  /** The steps. @default [] */
  readonly steps = input<readonly NasStep[]>([]);
  /** `horizontal`, `vertical`, or `responsive` to stack the steps only on phones. @default 'horizontal' */
  readonly orientation = input<'horizontal' | 'vertical' | 'responsive'>('horizontal');
  /** A name for the steps, for screen readers. @default null */
  readonly label = input<string | null>(null);
  /** The test ID. Each step is `{id}-step-{step id}`. @default null */
  readonly testId = input<string | null>(null);

  protected readonly words = injectWords('steps', {
    done: 'done',
    current: 'current step',
    upcoming: 'upcoming',
    blocked: 'blocked',
    failed: 'failed',
  });
  protected readonly listClass = computed(() => LIST_CLASS[this.orientation()]);
  protected readonly labelClass = computed(() => LABEL_CLASS[this.orientation()]);

  protected stepTestId(step: NasStep): string | null {
    return testIdOf(this.testId(), `step-${testIdKey(step.id)}`);
  }
}

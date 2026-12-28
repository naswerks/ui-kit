import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasPageHeader, type NasBreadcrumb } from '@naswerks/ui-kit/page-header';
import { NasSteps, type NasStep } from '@naswerks/ui-kit/steps';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/** A step, with an optional state and reason. */
export interface NasWizardStep {
  readonly id: string;
  readonly label: string;
  readonly state?: 'blocked' | 'failed' | null;
  /** Why the step is blocked or failed. It only shows in those two states. */
  readonly reason?: string | null;
}

/**
 * A page layout for a task with several steps.
 *
 * Next
 * waits while `canNext` is false, its reason on its tooltip (`nextReason`), and is busy while `busy`; on the last step it reads
 * Finish and emits `finished`. Each move puts focus on the body, which is named by its step, so a screen reader hears where the
 * person is. A page that wants another footer projects its own as `[frame-moves]` and calls `back()` and `next()` from it. The
 * page guards its leaving with `injectLeaveGuard`.
 */
@Component({
  selector: 'nas-wizard-frame',
  imports: [NasPageHeader, NasSteps, NasTestId, NasTooltip],
  templateUrl: './wizard-frame.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full min-h-0 flex-col gap-4' },
})
export class NasWizardFrame {
  /** The title. */
  readonly heading = input.required<string>();
  /** The breadcrumbs. @default [] */
  readonly breadcrumbs = input<readonly NasBreadcrumb[]>([]);
  /** The steps. @default [] */
  readonly steps = input<readonly NasWizardStep[]>([]);
  /** The current step, starting at 0. Two-way. */
  readonly step = model<number>(0);
  /** Whether the user can go to the next step. @default true */
  readonly canNext = input(true, { transform: booleanAttribute });
  /** Why the user can't go on yet. Shown as a tooltip on Next. @default null */
  readonly nextReason = input<string | null>(null);
  /** Whether the step is being saved. @default false */
  readonly busy = input(false, { transform: booleanAttribute });
  /** The test ID. The buttons are `{id}-back` and `{id}-next`, and the content is `{id}-body`. @default null */
  readonly testId = input<string | null>(null);
  /** The user clicked Finish on the last step. */
  readonly finished = output<void>();

  private readonly injector = inject(Injector);
  protected readonly words = injectWords('wizardFrame', { back: 'Back', next: 'Next', finish: 'Finish' });
  private readonly body = viewChild.required<ElementRef<HTMLElement>>('body');
  protected readonly last = computed(() => this.step() >= this.steps().length - 1);
  protected readonly current = computed(() => this.steps()[this.step()] ?? null);
  /** The steps as the steps part draws them: done before the current one, current, not yet after it, or the step's own state. */
  protected readonly drawn = computed((): NasStep[] =>
    this.steps().map((step, i) => ({
      id: step.id,
      label: step.label,
      state: step.state ?? (i < this.step() ? 'done' : i === this.step() ? 'current' : 'upcoming'),
      reason: step.reason ?? null,
    })),
  );
  protected readonly ids = computed(() => ({
    back: testIdOf(this.testId(), 'back'),
    next: testIdOf(this.testId(), 'next'),
    body: testIdOf(this.testId(), 'body'),
  }));
  protected readonly waits = computed(() => !this.canNext() || this.busy());

  /** Goes back one step. Does nothing on the first step. */
  back(): void {
    if (this.step() === 0) return;
    this.move(this.step() - 1);
  }

  /** Goes to the next step, or emits `finished` on the last one. Does nothing while `canNext` is false or `busy` is true. */
  next(): void {
    if (this.waits()) return;
    if (this.last()) {
      this.finished.emit();
      return;
    }
    this.move(this.step() + 1);
  }

  private move(to: number): void {
    this.step.set(to);
    afterNextRender(() => this.body().nativeElement.focus(), { injector: this.injector });
  }
}

import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, computed, inject, input, signal } from '@angular/core';

/** One page of the lab: so many lines, drawn at once or after a wait, as a page that asks a server draws them. */
@Component({
  selector: 'demo-shell-lab-page',
  templateUrl: './shell-lab-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellLabPage {
  /** How many lines the page holds. */
  readonly lines = input(0);
  /** How long they take to come, in milliseconds. */
  readonly wait = input(0);
  private readonly come = signal(false);
  protected readonly drawn = computed(() =>
    this.wait() === 0 || this.come() ? Array.from({ length: this.lines() }, (_, i) => i + 1) : [],
  );

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const timer = setTimeout(() => this.come.set(true), this.wait());
      destroyRef.onDestroy(() => clearTimeout(timer));
    });
  }
}

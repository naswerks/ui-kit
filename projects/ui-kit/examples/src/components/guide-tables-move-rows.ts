import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Step {
  readonly id: string;
  readonly name: string;
  readonly owner: string;
}

/** A table whose rows move from a menu on each row, so nobody has to drag. */
@Component({
  selector: 'nas-example-guide-tables-move-rows',
  imports: [NasMenu, NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-tables-move-rows.html',
})
export class NasExampleGuideTablesMoveRows {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /** Stands in for your server's list, in its saved order. */
  private readonly steps = signal<readonly Step[]>([
    { id: 'draft', name: 'Draft', owner: 'Ada Park' },
    { id: 'review', name: 'Review', owner: 'Ben Ortiz' },
    { id: 'approve', name: 'Approve', owner: 'Cleo Varga' },
    { id: 'publish', name: 'Publish', owner: 'Ada Park' },
  ]);

  protected readonly list = tableSource<Step>({ key: (row) => row.id, load: localRows(this.steps) });

  /** What a screen reader hears after a move. */
  protected readonly said = signal('');

  /** The moves of each row, by its position: the first row can't go up and the last can't go down. */
  protected readonly moves = computed((): readonly (readonly NasMenuItem[])[] => {
    const last = this.list.rows().length - 1;
    return this.list.rows().map((_, index) => [
      { id: 'up', label: 'Move up', disabled: index === 0 },
      { id: 'down', label: 'Move down', disabled: index === last, separator: true },
      { id: 'top', label: 'Move to top', disabled: index === 0 },
      { id: 'bottom', label: 'Move to bottom', disabled: index === last },
    ]);
  });

  protected move(from: number, how: string): void {
    const steps = [...this.steps()];
    const to = how === 'up' ? from - 1 : how === 'down' ? from + 1 : how === 'top' ? 0 : steps.length - 1;
    const [step] = steps.splice(from, 1);
    if (!step) return;
    steps.splice(to, 0, step);
    this.steps.set(steps); // save the new order on your server here
    this.said.set(`${step.name} moved to position ${to + 1} of ${steps.length}`);
    // Focus goes with the row: its button is found again once the row is drawn in its new place.
    void this.list.refresh().then(() =>
      afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>(`[data-testid="move-${step.id}"]`)?.focus(), {
        injector: this.injector,
      }),
    );
  }
}

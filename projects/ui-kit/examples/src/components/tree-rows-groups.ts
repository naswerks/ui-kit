import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGlyph } from '@naswerks/ui-kit';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { groupRows } from '@naswerks/ui-kit/table/tree';

interface Task {
  readonly id: string;
  readonly title: string;
  readonly area: string;
  readonly stage: string;
}

const TASKS: readonly Task[] = [
  { id: 'k1', title: 'Order the chairs', area: 'Hall', stage: 'To do' },
  { id: 'k2', title: 'Paint the doors', area: 'Hall', stage: 'Doing' },
  { id: 'k3', title: 'Fix the gate', area: 'Garden', stage: 'To do' },
  { id: 'k4', title: 'Plant the beds', area: 'Garden', stage: 'To do' },
  { id: 'k5', title: 'Hang the sign', area: 'Hall', stage: 'To do' },
];

/** Rows grouped under headings two levels deep, each heading opening and closing, its state kept by key as the rows change. */
@Component({
  selector: 'nas-example-tree-rows-groups',
  imports: [NasTable, NasGlyph],
  templateUrl: './tree-rows-groups.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTreeRowsGroups {
  protected readonly tasks = tableSource<Task>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: TASKS.slice(start, start + count), total: TASKS.length }),
  });
  protected readonly grouped = groupRows(() => this.tasks.rows(), { by: (row) => [row.area, row.stage], key: (row) => row.id });
}

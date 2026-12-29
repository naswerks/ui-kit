import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGlyph } from '@naswerks/ui-kit';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { groupRows } from '@naswerks/ui-kit/table/tree';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

interface Task {
  readonly id: string;
  readonly title: string;
  readonly area: string;
  readonly stage: string;
}

const AREAS = ['Hall', 'Garden', 'Kitchen', 'Roof', 'Cellar'];
const STAGES = ['To do', 'Doing', 'Done'];

const TASKS: readonly Task[] = Array.from({ length: 10_000 }, (_, i) => ({
  id: `k${i + 1}`,
  title: `Task ${i + 1}`,
  area: AREAS[i % AREAS.length]!,
  stage: STAGES[(i * 7) % STAGES.length]!,
}));

/** 10,000 rows under headings two levels deep, with virtual rows: the headings and the rows near the screen are drawn, and no others. */
@Component({
  selector: 'nas-example-virtual-rows-groups',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasVirtualRows, NasGlyph],
  templateUrl: './virtual-rows-groups.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleVirtualRowsGroups {
  protected readonly tasks = tableSource<Task>({ key: (row) => row.id, pageSize: TASKS.length, load: localRows(TASKS) });
  protected readonly groups = groupRows(() => this.tasks.rows(), { by: (row) => [row.area, row.stage], key: (row) => row.id });
}

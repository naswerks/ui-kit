import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';

interface Site {
  readonly id: string;
  readonly name: string;
  readonly months: readonly number[];
  readonly total: number;
}

const months = (first: number): readonly number[] => Array.from({ length: 12 }, (_, at) => first + ((at * 7) % 11));
const site = (id: string, name: string, first: number): Site => ({
  id,
  name,
  months: months(first),
  total: months(first).reduce((sum, month) => sum + month, 0),
});
const SITES: readonly Site[] = [site('s1', 'Harbor', 12), site('s2', 'Hill', 30), site('s3', 'Mill', 21)];

/** A wide table with its first column held at the start edge and its last at the end edge: the months scroll between them. */
@Component({
  selector: 'nas-example-column-pin-ends',
  imports: [NasTable, NasColumnPin],
  templateUrl: './column-pin-ends.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleColumnPinEnds {
  protected readonly months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  protected readonly sites = tableSource<Site>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: SITES.slice(start, start + count), total: SITES.length }),
  });
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';

interface Site {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly months: readonly number[];
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SITES: readonly Site[] = ['Quarry Road', 'Mill Lane', 'Station Yard', 'Old Pier'].map((name, i) => ({
  id: `s${i + 1}`,
  name,
  region: i % 2 === 0 ? 'North' : 'South',
  months: MONTHS.map((_, m) => 100 + ((i * 31 + m * 17) % 90)),
}));

/** A wide table: its first two columns stay at the start edge while the months scroll under them. */
@Component({
  selector: 'nas-example-column-pin-wide',
  imports: [NasTable, NasColumnPin],
  templateUrl: './column-pin-wide.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleColumnPinWide {
  protected readonly months = MONTHS;
  protected readonly sites = tableSource<Site>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: SITES.slice(start, start + count), total: SITES.length }),
  });
}

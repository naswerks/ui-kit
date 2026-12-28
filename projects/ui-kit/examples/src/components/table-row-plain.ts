import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTableRow, NasTableRowLink } from '@naswerks/ui-kit/table/row';

interface Room {
  readonly name: string;
  readonly seats: number;
}

/** Rows the page holds, in a table with no source: a press anywhere on a row presses its name. */
@Component({
  selector: 'nas-example-table-row-plain',
  imports: [NasTableRow, NasTableRowLink],
  templateUrl: './table-row-plain.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTableRowPlain {
  protected readonly rooms: readonly Room[] = [
    { name: 'Oak', seats: 12 },
    { name: 'Elm', seats: 6 },
    { name: 'Birch', seats: 4 },
  ];
  protected readonly opened = signal('');
}

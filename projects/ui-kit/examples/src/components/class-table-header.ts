import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A daisyUI table with a header and a checkbox. */
@Component({
  selector: 'nas-example-class-table-header',
  templateUrl: './class-table-header.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassTableHeader {}

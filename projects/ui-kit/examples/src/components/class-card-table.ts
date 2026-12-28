import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A card with a table in it. */
@Component({
  selector: 'nas-example-class-card-table',
  templateUrl: './class-card-table.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassCardTable {}

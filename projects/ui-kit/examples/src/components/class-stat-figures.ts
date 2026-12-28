import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's stats as a description list, so each figure is read with its title. */
@Component({
  selector: 'nas-example-class-stat-figures',
  templateUrl: './class-stat-figures.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassStatFigures {}

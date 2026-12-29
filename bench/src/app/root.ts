import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { shown } from './case';

/** The page: nothing, then the one grid the runner mounts. */
@Component({
  selector: 'bench-root',
  imports: [NgComponentOutlet],
  templateUrl: './root.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Root {
  protected readonly shown = shown;
}

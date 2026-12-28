import { ChangeDetectionStrategy, Component, afterNextRender, input, signal } from '@angular/core';

/**
 * A row that takes its height after the render, as a part that lays itself out does: drawn 16 px tall, then 96 once it has
 * rendered. The browser lane follows a list of them to its bottom.
 */
@Component({
  selector: 'li[demoLateRow]',
  templateUrl: './late-row.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block overflow-hidden', '[style.height.px]': 'height()' },
})
export class LateRow {
  readonly label = input.required<string>();
  protected readonly height = signal(16);

  constructor() {
    afterNextRender(() => this.height.set(96));
  }
}

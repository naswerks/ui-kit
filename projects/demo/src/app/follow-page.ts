import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { NasFollowBottom } from '@naswerks/ui-kit';
import { LateRow } from './late-row';

/**
 * A followed list that grows at its end, as a conversation does: each press asks for a row, the row lands later, as a server's
 * reply does (a task of its own, between two frames), the list follows it, and the row takes its height after the render that
 * drew it.
 */
@Component({
  selector: 'demo-follow-page',
  imports: [NasFollowBottom, LateRow],
  templateUrl: './follow-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FollowPage {
  private readonly log = viewChild.required(NasFollowBottom);
  protected readonly rows = signal<readonly string[]>(Array.from({ length: 6 }, (_, i) => `Row ${i + 1}`));

  protected add(): void {
    setTimeout(() => this.arrive());
  }

  private arrive(): void {
    this.rows.update((rows) => [...rows, `Row ${rows.length + 1}`]);
    this.log().follow();
  }
}

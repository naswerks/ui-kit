import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NasBulletList, NasBulletSlot, listToHtml } from '@naswerks/ui-kit/forms/bullet-list';

/** Release notes as a bullet list: a tool beside the current item, and the list as the HTML a host may store. */
@Component({
  selector: 'nas-example-bullet-list-notes',
  imports: [NasBulletList, NasBulletSlot],
  templateUrl: './bullet-list-notes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleBulletListNotes {
  protected readonly notes = signal<readonly string[]>(['Faster export of large reports', 'A clearer error when a file is too big']);
  protected readonly html = computed(() => listToHtml(this.notes()));
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ConfirmDelete } from './guide-recipes-confirm-delete';

/** A page deletes through the service. */
@Component({
  selector: 'nas-example-guide-recipes-confirm',
  templateUrl: './guide-recipes-confirm.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideRecipesConfirm {
  private readonly confirmDelete = inject(ConfirmDelete);
  protected readonly said = signal('');

  protected async remove(): Promise<void> {
    const outcome = await this.confirmDelete.ask('tag', 'release', ['Inbox', 'Drafts'], async () => 'deleted');
    this.said.set(outcome.confirmed ? 'Deleted.' : 'Kept.');
  }
}

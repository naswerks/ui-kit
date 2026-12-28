import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NasConfirm } from '@naswerks/ui-kit';

/** A confirmation that fails the first time and then succeeds. */
@Component({
  selector: 'nas-example-confirm-delete',
  templateUrl: './confirm-delete.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleConfirmDelete {
  private readonly confirm = inject(NasConfirm);
  protected readonly said = signal('');
  private tries = 0;

  protected async remove(): Promise<void> {
    const outcome = await this.confirm.ask({
      heading: 'Delete the tag',
      context: 'release',
      body: 'Every view that uses it loses it.',
      act: 'Delete',
      danger: true,
      affected: ['Inbox', 'Drafts', 'Sent', 'Archive', 'Starred', 'Shared with me', 'Later'],
      testId: 'delete-tag',
      run: () =>
        new Promise<string>((done, fail) =>
          setTimeout(() => (++this.tries === 1 ? fail(new Error('The tag is in use by a rule.')) : done('deleted')), 800),
        ),
    });
    this.said.set(outcome.confirmed ? 'Deleted.' : 'Kept.');
  }

  protected async erase(): Promise<void> {
    const outcome = await this.confirm.ask({
      heading: 'Erase the workspace',
      body: 'Its files, its history and its members go. This cannot be undone.',
      act: 'Erase',
      danger: true,
      phrase: 'erase demo',
      testId: 'erase',
    });
    this.said.set(outcome.confirmed ? 'Erased.' : 'Kept.');
  }
}

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Invite } from './guide-recipes-dialog-invite';

/** A page asks, and waits for the result. */
@Component({
  selector: 'nas-example-guide-recipes-dialog',
  templateUrl: './guide-recipes-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideRecipesDialog {
  private readonly invite = inject(Invite);
  protected readonly said = signal('');

  protected async add(): Promise<void> {
    const name = await this.invite.ask('Support');
    if (name) this.said.set(`${name} is invited`);
  }
}

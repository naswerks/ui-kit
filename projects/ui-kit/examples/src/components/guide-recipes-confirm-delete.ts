import { Injectable, inject } from '@angular/core';
import { NasConfirm, type NasConfirmOutcome } from '@naswerks/ui-kit';

/** Every delete of the app asks the same way. */
@Injectable({ providedIn: 'root' })
export class ConfirmDelete {
  private readonly confirm = inject(NasConfirm);

  /** Asks before deleting, then runs the delete. */
  ask<T>(thing: string, name: string, affected: readonly string[], run: () => Promise<T>): Promise<NasConfirmOutcome<T>> {
    return this.confirm.ask({
      heading: `Delete the ${thing}`,
      context: name,
      body: 'This cannot be undone.',
      act: 'Delete',
      danger: true,
      glyph: 'cross',
      affected,
      run,
    });
  }
}

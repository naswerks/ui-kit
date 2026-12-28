import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasContextMenu } from '@naswerks/ui-kit/forms/menu';

/** A card with a right-click menu. */
@Component({
  selector: 'nas-example-menu-context',
  imports: [NasContextMenu],
  templateUrl: './menu-context.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleMenuContext {
  protected readonly ran = signal('');
  protected readonly items: readonly NasMenuItem[] = [
    { id: 'open', label: 'Open', icon: 'next' },
    { id: 'copy', label: 'Copy the link', icon: 'copy' },
    {
      id: 'move',
      label: 'Move to',
      items: [
        { id: 'inbox', label: 'Inbox' },
        { id: 'archive', label: 'Archive' },
      ],
    },
    { id: 'delete', label: 'Delete', danger: true },
  ];
}

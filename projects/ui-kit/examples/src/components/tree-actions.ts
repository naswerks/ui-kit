import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTree, type NasTreeAction, type NasTreeActionPicked, type NasTreeNode } from '@naswerks/ui-kit/lists/tree';

/** Files with a menu of actions on each: a folder can be renamed, a file also copied or deleted, unless it is locked. */
@Component({
  selector: 'nas-example-tree-actions',
  imports: [NasTree],
  templateUrl: './tree-actions.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTreeActions {
  protected readonly nodes: readonly NasTreeNode[] = [
    {
      key: 'reports',
      label: 'Reports',
      children: [
        { key: 'budget', label: 'Budget' },
        { key: 'forecast', label: 'Forecast', note: 'locked' },
      ],
    },
    { key: 'notes', label: 'Notes' },
  ];
  protected readonly open = signal<readonly string[]>(['reports']);
  protected readonly last = signal('');

  protected readonly actions = (node: NasTreeNode): readonly NasTreeAction[] =>
    node.children
      ? [{ id: 'rename', label: 'Rename' }]
      : [
          { id: 'rename', label: 'Rename' },
          { id: 'copy', label: 'Make a copy' },
          { id: 'delete', label: 'Delete', disabled: node.note === 'locked' },
        ];

  protected picked({ node, action }: NasTreeActionPicked): void {
    this.last.set(`${node.label}: ${action}`);
  }
}

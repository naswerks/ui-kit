import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasTree, type NasTreeNode } from '@naswerks/ui-kit/lists/tree';

/** Twenty folders of fifty files: a search above, and past two hundred open rows only those near the screen are drawn. */
@Component({
  selector: 'nas-example-tree-folders',
  imports: [NasTree],
  templateUrl: './tree-folders.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTreeFolders {
  protected readonly nodes: readonly NasTreeNode[] = Array.from({ length: 20 }, (_, f) => ({
    key: `folder-${f + 1}`,
    label: `Folder ${f + 1}`,
    children: Array.from({ length: 50 }, (_, i) => ({ key: `file-${f + 1}-${i + 1}`, label: `File ${f + 1}.${i + 1}` })),
  }));
  protected readonly open = signal<readonly string[]>(this.nodes.map((node) => node.key));
  protected readonly opened = signal('');
}

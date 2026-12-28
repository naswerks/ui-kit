import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasGlyph } from '@naswerks/ui-kit';
import { NasTable, tableSource, type NasTableAnswer } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { treeRows, type NasTreeRow } from '@naswerks/ui-kit/table/tree';

interface Entry {
  readonly id: string;
  readonly name: string;
  readonly folder: boolean;
}

const FOLDERS: readonly Entry[] = ['Drawings', 'Drafts', 'Photos', 'Contracts'].map((name) => ({ id: name, name, folder: true }));
const FILES: Readonly<Record<string, readonly string[]>> = {
  Drawings: ['Ground floor', 'First floor'],
  Photos: ['Front door', 'Garden'],
};

/** A tree over a source: each folder reads its files as it opens, and says on its own row when they are none, not read or refused. */
@Component({
  selector: 'nas-example-tree-rows-folders',
  imports: [NasTable, NasTableState, NasGlyph],
  templateUrl: './tree-rows-folders.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleTreeRowsFolders {
  private photosAsked = false;

  protected readonly entries = tableSource<Entry>({
    key: (row) => row.id,
    load: async ({ parentKey }) => (parentKey ? this.files(parentKey) : { rows: FOLDERS, total: FOLDERS.length }),
  });
  protected readonly tree = treeRows(this.entries, { hasChildren: (row) => row.folder });

  /** How an open folder's files stand, in words. */
  protected says(item: NasTreeRow<Entry>): string {
    if (item.children === 'loading') return 'Loading';
    if (item.children === 'error') return 'Could not be read';
    if (item.children === 'denied') return 'You may not see them';
    return item.children === 'empty' ? 'None' : item.children === 'ready' ? String(item.count) : '';
  }

  /** Stands in for a server: Photos fails the first time, and Contracts is refused. */
  private files(folder: string): NasTableAnswer<Entry> {
    if (folder === 'Contracts') return { denied: true };
    if (folder === 'Photos' && !this.photosAsked) {
      this.photosAsked = true;
      throw new Error('The photos could not be read');
    }
    const names = FILES[folder] ?? [];
    return { rows: names.map((name) => ({ id: `${folder}/${name}`, name, folder: false })), total: names.length };
  }
}

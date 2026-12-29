import type { NasTableSource } from '@naswerks/ui-kit/table/source';
import type { Filters } from './connection';
import type { Row } from './data';
import type { Handle } from './handle';

/** The source of a server's list: its filter is one value per column. */
export type ServerList = NasTableSource<Row, string, Filters>;

/** The source's own calls, for the runner. A filter keeps the rows whose column is one of a list of values, here a list of one. */
export function serverHandle(list: ServerList): Partial<Handle> {
  return {
    sort: (key, dir) => void list.setSort(key, { dir }),
    filter: (key, text) => void list.setFilter({ ...list.filter(), [key]: [text] }),
    update: (row) => list.setRow(row),
    updateAll: null,
    ids: () => list.rows().map((row) => row.id),
  };
}

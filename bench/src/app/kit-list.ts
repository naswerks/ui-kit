import { setRows } from '@parts/set-rows';
import { localRows, tableSource, type NasTableSource } from '@naswerks/ui-kit/table/source';
import { ROWS, type Row } from './data';
import { setHandle } from './handle';

/** The source of the rows the page holds: its filter is a text, `null` for none. */
export type LocalList = NasTableSource<Row, string, string | null>;

/**
 * A source over the page's rows as a page writes one: every row in one page, sorted and filtered by `localRows`. The filter keeps
 * the rows whose name holds a text, whatever its case. It hands the runner the source's own calls.
 */
export function localList(): LocalList {
  const list = tableSource<Row, string, string | null>({
    key: (row) => row.id,
    pageSize: Math.max(1, ROWS.length),
    filter: null,
    load: localRows<Row, string | null>(ROWS, { filter: (row, text) => row.name.toLowerCase().includes(text) }),
  });
  const many = setRows;
  setHandle({
    sort: (key, dir) => void list.setSort(key, { dir }),
    filter: (_key, text) => void list.setFilter(text.toLowerCase()),
    update: (row) => list.setRow(row),
    updateAll: many ? (rows) => many(list, rows) : null,
    stream: (row) => list.setRow(row),
    ids: () => list.rows().map((row) => row.id),
  });
  return list;
}

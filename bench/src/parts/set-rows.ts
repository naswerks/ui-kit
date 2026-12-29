import type { NasTableSource } from '@naswerks/ui-kit/table/source';

/** Puts many changed rows into a source with the kit's one call. */
export const setRows: (<Row, K, F>(source: NasTableSource<Row, K, F>, rows: readonly Row[]) => void) | null = (source, rows) =>
  source.setRows(rows);

import type { NasTableSource } from '@naswerks/ui-kit/table/source';

/** The kit under test puts changed rows in one at a time: it has no call for many. */
export const setRows: (<Row, K, F>(source: NasTableSource<Row, K, F>, rows: readonly Row[]) => void) | null = null;

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { columnsOf, type NasColumn } from '@naswerks/ui-kit/table/columns';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { NasColumnResize } from '@naswerks/ui-kit/table/resize';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasColumnGap, NasVirtualColumn, NasVirtualColumns } from '@naswerks/ui-kit/table/virtual-columns';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

/** A reading: its name, and a value for each of its measures, `m1` to `m200`. */
interface Reading {
  readonly id: string;
  readonly name: string;
  readonly [measure: string]: string | number;
}

const MEASURES = 200;

/**
 * `count` readings, the same on every run. A measure's value is a thousand times its reading's number plus its own: `12007` is
 * reading 12, measure 7, so a script can tell from a cell's text whether it stands in its own row and column.
 */
function readings(count: number): Reading[] {
  return Array.from({ length: count }, (_, r) => {
    const reading: { id: string; name: string; [measure: string]: string | number } = { id: `r${r + 1}`, name: `Reading ${r + 1}` };
    for (let m = 1; m <= MEASURES; m += 1) reading[`m${m}`] = (r + 1) * 1000 + m;
    return reading;
  });
}

/**
 * A wide table: 10,000 readings of 200 measures, drawn as virtual rows and virtual columns, the name pinned at the start, each
 * measure's column resized by its edge. `?rows=40` holds 40 readings (a script that prints them all), `?dir=rtl` draws the page
 * right to left, and `?overscan=30000` draws columns that far past the screen: every column, the virtual columns' control.
 */
@Component({
  selector: 'demo-table-wide-page',
  imports: [
    NasTable,
    NasTableScroll,
    NasStickyHeader,
    NasTableRow,
    NasTableState,
    NasColumnPin,
    NasColumnResize,
    NasVirtualRows,
    NasVirtualColumns,
    NasVirtualColumn,
    NasColumnGap,
  ],
  templateUrl: './table-wide-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableWidePage {
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;
  protected readonly rtl = this.query.get('dir') === 'rtl';
  protected readonly overscan = Number(this.query.get('overscan')) || 200;
  // Made as the page opens, never as the demo starts: every other page would wait for two million values.
  private readonly held = readings(Math.max(1, Number(this.query.get('rows')) || 10_000));

  protected readonly list = tableSource<Reading>({
    key: (row) => row.id,
    pageSize: this.held.length,
    load: localRows(this.held),
  });

  /** A column for each measure, as wide as its label and its longest value need. A resized column keeps its new width here. */
  protected readonly columns = signal<readonly NasColumn[]>(
    columnsOf([this.held[0]!, this.held.at(-1)!], { skip: ['id', 'name'], label: (key) => `Measure ${key.slice(1)}`, min: 136 }),
  );

  protected resize(key: string, width: number): void {
    this.columns.update((columns) => columns.map((column) => (column.key === key ? { ...column, width } : column)));
  }
}

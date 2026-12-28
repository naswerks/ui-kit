import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NasTable, tableSource } from '@naswerks/ui-kit/table/source';
import { NasTableState } from '@naswerks/ui-kit/table/state';

interface Payment {
  readonly id: string;
  readonly payee: string;
  readonly note: string;
  readonly amount: number;
}

/** Stands in for your server's list. */
const PAYMENTS: readonly Payment[] = [
  { id: 'p1', payee: 'Park, Ada', note: 'The "blue" folder', amount: 120.5 },
  { id: 'p2', payee: 'Ben Ortiz', note: '=1+1', amount: -30 },
];

/** One value as a cell of a CSV file. */
export function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value);
  const formula = typeof value === 'string' && /^\s*[=+\-@]|^[\t\r\n]/.test(value);
  return `"${(formula ? `'${text}` : text).replaceAll('"', '""')}"`;
}

/** Rows as the text of a CSV file, a header row first. */
export function toCsv<Row>(rows: readonly Row[], columns: readonly { readonly label: string; value(row: Row): unknown }[]): string {
  const lines = [columns.map((column) => column.label), ...rows.map((row) => columns.map((column) => column.value(row)))];
  return lines.map((cells) => cells.map(csvCell).join(',')).join('\r\n');
}

/** A table whose loaded rows download as a CSV file. */
@Component({
  selector: 'nas-example-guide-tables-csv',
  imports: [NasTable, NasTableState],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-tables-csv.html',
})
export class NasExampleGuideTablesCsv {
  private readonly document = inject(DOCUMENT);

  protected readonly list = tableSource<Payment>({
    key: (row) => row.id,
    load: async ({ start, count }) => ({ rows: PAYMENTS.slice(start, start + count), total: PAYMENTS.length }),
  });

  protected download(): void {
    const csv = toCsv(this.list.rows(), [
      { label: 'Payee', value: (row) => row.payee },
      { label: 'Note', value: (row) => row.note },
      { label: 'Amount', value: (row) => row.amount },
    ]);
    // The mark at the start tells a spreadsheet that the file is UTF-8.
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const link = this.document.createElement('a');
    link.href = url;
    link.download = 'payments.csv';
    link.click();
    URL.revokeObjectURL(url);
  }
}

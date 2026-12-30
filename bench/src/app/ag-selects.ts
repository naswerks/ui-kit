import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AgGridAngular, type ICellRendererAngularComp } from 'ag-grid-angular';
import type { ColDef, ICellRendererParams } from 'ag-grid-community';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { AgRows } from './ag-rows';
import { OWNERS, STATUSES, columnsFor, optionsOf, type Row } from './data';

/** What a column hands its select: its choices and its name. */
interface SelectCellParams {
  readonly options: readonly { readonly value: string; readonly label: string }[];
  readonly label: string;
}

/** A cell that is the kit's select, in AG Grid: the same component the kit's table draws in the same cell. */
@Component({
  selector: 'bench-ag-select',
  imports: [NasSelect],
  templateUrl: './select.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgSelectCell implements ICellRendererAngularComp {
  protected readonly value = signal('');
  protected readonly options = signal<SelectCellParams['options']>([]);
  protected readonly label = signal('');

  agInit(params: ICellRendererParams<Row, string> & SelectCellParams): void {
    this.refresh(params);
  }

  refresh(params: ICellRendererParams<Row, string> & SelectCellParams): boolean {
    this.value.set(params.value ?? '');
    this.options.set(params.options);
    this.label.set(params.label);
    return true;
  }
}

const STATUS_CHOICES = optionsOf(STATUSES);
const OWNER_CHOICES = optionsOf(OWNERS);
/** The four columns that draw a select, each with the row's field it shows, as the kit's page draws them. */
const SELECTS: Readonly<Record<string, { readonly field: string } & SelectCellParams>> = {
  status: { field: 'status', options: STATUS_CHOICES, label: 'Status' },
  owner: { field: 'owner', options: OWNER_CHOICES, label: 'Owner' },
  amount: { field: 'status', options: STATUS_CHOICES, label: 'Next status' },
  due: { field: 'owner', options: OWNER_CHOICES, label: 'Reviewer' },
};

/** AG Grid Community over the page's rows with the kit's select in four cells of every row. */
@Component({
  selector: 'bench-ag-selects',
  imports: [AgGridAngular],
  templateUrl: './ag-rows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgSelects extends AgRows {
  protected override readonly columns = columnsFor(6).map((column) => {
    const select = SELECTS[column.key];
    return {
      colId: column.key,
      field: select?.field ?? column.key,
      headerName: column.label,
      width: column.width,
      ...(select ? { cellRenderer: AgSelectCell, cellRendererParams: { options: select.options, label: select.label } } : {}),
    } as ColDef<Row>;
  });
}

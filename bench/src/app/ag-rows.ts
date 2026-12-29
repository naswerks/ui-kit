import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { AgGridAngular, type ICellRendererAngularComp } from 'ag-grid-angular';
import {
  themeQuartz,
  type ColDef,
  type GetRowIdParams,
  type GridReadyEvent,
  type ICellRendererParams,
  type RowHeightParams,
} from 'ag-grid-community';
import './ag-modules';
import { CASE } from './case';
import { HEADER_HEIGHT, ROW_HEIGHT, ROWS, columnsFor, heightOf, type Row } from './data';
import { setHandle } from './handle';

/** A status drawn as a badge: a cell that is an Angular component, in AG Grid. */
@Component({ selector: 'bench-ag-badge', templateUrl: './badge.html', changeDetection: ChangeDetectionStrategy.OnPush })
export class AgBadgeCell implements ICellRendererAngularComp {
  protected readonly text = signal('');

  agInit(params: ICellRendererParams<Row, string>): void {
    this.text.set(params.value ?? '');
  }

  refresh(params: ICellRendererParams<Row, string>): boolean {
    this.text.set(params.value ?? '');
    return true;
  }
}

/** A name drawn as a link: a cell that is an Angular component, in AG Grid. */
@Component({ selector: 'bench-ag-link', templateUrl: './link.html', changeDetection: ChangeDetectionStrategy.OnPush })
export class AgLinkCell implements ICellRendererAngularComp {
  protected readonly text = signal('');
  protected readonly to = signal('');

  agInit(params: ICellRendererParams<Row, string>): void {
    this.refresh(params);
  }

  refresh(params: ICellRendererParams<Row, string>): boolean {
    this.text.set(params.value ?? '');
    this.to.set(`#${params.data?.id ?? ''}`);
    return true;
  }
}

const RENDERERS: Readonly<Record<string, ColDef<Row>['cellRenderer']>> = { name: AgLinkCell, status: AgBadgeCell };

/**
 * AG Grid Community over rows the page holds: its client-side row model, with no row animation, a row id for updates, plain value
 * cells unless the case asks for components, and the kit's row and header heights.
 */
@Component({
  selector: 'bench-ag-rows',
  imports: [AgGridAngular],
  templateUrl: './ag-rows.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgRows {
  protected readonly theme = themeQuartz;
  protected readonly rows = ROWS;
  protected readonly rowHeight = ROW_HEIGHT;
  protected readonly headerHeight = HEADER_HEIGHT;
  protected readonly columns = columnsFor(CASE.columns).map(
    (column) =>
      ({
        colId: column.key,
        field: column.key,
        headerName: column.label,
        width: column.width,
        filter: column.key === 'name' ? 'agTextColumnFilter' : false,
        ...(CASE.cells === 'components' && RENDERERS[column.key] ? { cellRenderer: RENDERERS[column.key] } : {}),
      }) as ColDef<Row>,
  );
  protected readonly idOf = (params: GetRowIdParams<Row>): string => params.data.id;
  protected readonly heightOfRow =
    CASE.heights === 3 ? (params: RowHeightParams<Row>): number => (params.data ? heightOf(params.data) : ROW_HEIGHT) : undefined;

  protected ready({ api }: GridReadyEvent<Row>): void {
    setHandle({
      sort: (key, dir) => void api.applyColumnState({ state: [{ colId: key, sort: dir }], defaultState: { sort: null } }),
      filter: (key, text) => api.setFilterModel({ [key]: { filterType: 'text', type: 'contains', filter: text } }),
      update: (row) => void api.applyTransaction({ update: [row] }),
      updateAll: (rows) => void api.applyTransaction({ update: [...rows] }),
      // Its call for many changes a second: the grid gathers them and puts them in every 50 ms.
      stream: (row) => api.applyTransactionAsync({ update: [row] }),
      ids: () => {
        const ids: string[] = [];
        api.forEachNode((node) => {
          if (node.data) ids.push(node.data.id);
        });
        return ids;
      },
    });
  }
}

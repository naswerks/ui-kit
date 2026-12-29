import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AgGridAngular } from 'ag-grid-angular';
import { themeQuartz, type ColDef, type GridReadyEvent, type IDatasource, type IGetRowsParams } from 'ag-grid-community';
import './ag-modules';
import { CASE } from './case';
import { cursorPage, offsetPage, type Question } from './connection';
import { HEADER_HEIGHT, ROW_HEIGHT, columnsFor, type Row } from './data';
import { setHandle } from './handle';

/** What the grid asks for as the page's own connection takes it: the block, the sort, and each column's filter as a list of one. */
function questionOf(params: IGetRowsParams): Question {
  const models = (params.filterModel ?? {}) as Readonly<Record<string, { readonly filter?: unknown }>>;
  return {
    start: params.startRow,
    count: params.endRow - params.startRow,
    sort: params.sortModel.map(({ colId, sort }) => ({ key: colId, dir: sort === 'desc' ? 'desc' : 'asc' })),
    filter: Object.fromEntries(Object.entries(models).map(([key, model]) => [key, [model.filter]])),
  };
}

/** Blocks read by offset: any block can be asked for at any time. */
function offsetSource(): IDatasource {
  return {
    getRows: (params) => {
      offsetPage(CASE.api, questionOf(params)).then(
        (page) => params.successCallback(page.rows, page.total),
        () => params.failCallback(),
      );
    },
  };
}

/**
 * Blocks read by cursor. The grid asks by row and a connection answers by cursor, so the cursor each block ends at is kept by the
 * row the next block starts at, as a promise while the block is on its way: a block asked for before the one above it has landed
 * waits for it. A block whose start no block ended at cannot be read, and fails. A new sort or filter is a new list.
 */
function cursorSource(): IDatasource {
  let asked = '';
  let ends = new Map<number, Promise<string | null>>();
  return {
    getRows: (params) => {
      const question = questionOf(params);
      const list = JSON.stringify([question.sort, question.filter]);
      if (list !== asked) {
        asked = list;
        ends = new Map();
      }
      const after: Promise<string | null> | undefined = question.start === 0 ? Promise.resolve(null) : ends.get(question.start);
      if (!after) {
        params.failCallback();
        return;
      }
      const page = after.then((cursor) => cursorPage(CASE.api, question, cursor));
      ends.set(
        params.endRow,
        page.then(
          (answer) => answer.endCursor,
          () => null,
        ),
      );
      page.then(
        (answer) => params.successCallback(answer.rows, answer.total),
        () => params.failCallback(),
      );
    },
  };
}

/**
 * AG Grid Community over a server's list: its infinite row model, blocks of a hundred rows, the wait for a fast scroll to stop and
 * the most blocks kept from the page's address, as the kit's list takes them.
 */
@Component({
  selector: 'bench-ag-server',
  imports: [AgGridAngular],
  templateUrl: './ag-server.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgServer {
  protected readonly theme = themeQuartz;
  protected readonly rowHeight = ROW_HEIGHT;
  protected readonly headerHeight = HEADER_HEIGHT;
  protected readonly blockSize = 100;
  protected readonly wait = CASE.wait > 0 ? CASE.wait : undefined;
  protected readonly limit = CASE.limit > 0 ? CASE.limit : undefined;
  protected readonly source = CASE.paging === 'cursor' ? cursorSource() : offsetSource();
  protected readonly columns = columnsFor(6).map(
    (column) =>
      ({
        colId: column.key,
        field: column.key,
        headerName: column.label,
        width: column.width,
        filter: column.key === 'status' ? 'agTextColumnFilter' : false,
      }) as ColDef<Row>,
  );

  protected ready({ api }: GridReadyEvent<Row>): void {
    setHandle({
      sort: (key, dir) => void api.applyColumnState({ state: [{ colId: key, sort: dir }], defaultState: { sort: null } }),
      filter: (key, text) => api.setFilterModel({ [key]: { filterType: 'text', type: 'equals', filter: text } }),
      update: () => undefined,
      updateAll: null,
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

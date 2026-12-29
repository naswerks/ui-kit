import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AgGridAngular } from 'ag-grid-angular';
import { themeQuartz, type ColDef, type GridOptions, type GridReadyEvent, type IDatasource, type IGetRowsParams } from 'ag-grid-community';
import { serverSideOptions } from '@parts/ag-enterprise';
import './ag-modules';
import { CASE } from './case';
import { cursorPage, offsetPage, type Page, type Question } from './connection';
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

/** Reads one block of the list for a grid, whichever row model asks. */
type Read = (question: Question) => Promise<Page>;

/** Blocks read by offset: any block can be asked for at any time. */
function offsetReader(): Read {
  return (question) => offsetPage(CASE.api, question);
}

/**
 * Blocks read by cursor. The grid asks by row and a connection answers by cursor, so the cursor each block ends at is kept by the
 * row the next block starts at, as a promise while the block is on its way: a block asked for before the one above it has landed
 * waits for it. A block whose start no block ended at cannot be read, and fails. A new sort or filter is a new list.
 */
function cursorReader(): Read {
  let asked = '';
  let ends = new Map<number, Promise<string | null>>();
  return (question) => {
    const list = JSON.stringify([question.sort, question.filter]);
    if (list !== asked) {
      asked = list;
      ends = new Map();
    }
    const after: Promise<string | null> | undefined = question.start === 0 ? Promise.resolve(null) : ends.get(question.start);
    if (!after) return Promise.reject(new Error('No block ended where this one starts.'));
    const page = after.then((cursor) => cursorPage(CASE.api, question, cursor));
    ends.set(
      question.start + question.count,
      page.then(
        (answer) => answer.endCursor,
        () => null,
      ),
    );
    return page;
  };
}

/** The Community edition's infinite row model over a reader. */
function infiniteOptions(read: Read): GridOptions<Row> {
  const source: IDatasource = {
    getRows: (params) => {
      read(questionOf(params)).then(
        (page) => params.successCallback(page.rows, page.total),
        () => params.failCallback(),
      );
    },
  };
  return { rowModelType: 'infinite', datasource: source };
}

/**
 * AG Grid over a server's list: the Community edition's infinite row model, or the Enterprise edition's server-side row model in
 * a run that loads it. Blocks of a hundred rows, the wait for a fast scroll to stop and the most blocks kept come from the page's
 * address, as the kit's list takes them.
 */
@Component({
  selector: 'bench-ag-server',
  imports: [AgGridAngular],
  templateUrl: './ag-server.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgServer {
  protected readonly theme = themeQuartz;
  private readonly read = CASE.paging === 'cursor' ? cursorReader() : offsetReader();
  protected readonly options: GridOptions<Row> = {
    ...(serverSideOptions ?? infiniteOptions)(this.read),
    rowHeight: ROW_HEIGHT,
    headerHeight: HEADER_HEIGHT,
    cacheBlockSize: 100,
    animateRows: false,
    ...(CASE.wait > 0 ? { blockLoadDebounceMillis: CASE.wait } : {}),
    ...(CASE.limit > 0 ? { maxBlocksInCache: CASE.limit } : {}),
  };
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

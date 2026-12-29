import type { GridOptions, IServerSideDatasource } from 'ag-grid-community';
import { AllEnterpriseModule, LicenseManager, ModuleRegistry } from 'ag-grid-enterprise';
import { CASE } from '../app/case';
import type { Page, Question } from '../app/connection';
import type { Row } from '../app/data';

// A run with `--enterprise`: every Enterprise module beside the Community ones, on every page that draws AG Grid. The license key
// comes with the page's address from the runner's environment, and is written nowhere. Without one the grid runs in its trial mode.
ModuleRegistry.registerModules([AllEnterpriseModule]);
if (CASE.license) LicenseManager.setLicenseKey(CASE.license);

/** The grid options that read a server's list by AG Grid Enterprise's server-side row model, a block at a time. */
export const serverSideOptions: ((read: (question: Question) => Promise<Page>) => GridOptions<Row>) | null = (read) => {
  const source: IServerSideDatasource = {
    getRows: (params) => {
      const { startRow, endRow, sortModel, filterModel } = params.request;
      const models = (filterModel ?? {}) as Readonly<Record<string, { readonly filter?: unknown }>>;
      const start = startRow ?? 0;
      read({
        start,
        count: (endRow ?? start + 100) - start,
        sort: sortModel.map(({ colId, sort }) => ({ key: colId, dir: sort === 'desc' ? 'desc' : 'asc' })),
        filter: Object.fromEntries(Object.entries(models).map(([key, model]) => [key, [model.filter]])),
      }).then(
        (page) => params.success({ rowData: page.rows, rowCount: page.total }),
        () => params.fail(),
      );
    },
  };
  return { rowModelType: 'serverSide', serverSideDatasource: source };
};

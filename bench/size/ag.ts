import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { AgGridAngular } from 'ag-grid-angular';
import {
  ClientSideRowModelApiModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  InfiniteRowModelModule,
  ModuleRegistry,
  NumberFilterModule,
  RowSelectionModule,
  TextFilterModule,
} from 'ag-grid-community';

// The modules that give AG Grid what the kit's table entries give: rows from an array and from a server, text and number filters,
// picked rows, a sort set by the page, and a changed row put in by its id. Its sort, its column widths and pins and its ARIA
// attributes are in its core, which every grid loads.
ModuleRegistry.registerModules([
  ClientSideRowModelApiModule,
  ClientSideRowModelModule,
  ColumnApiModule,
  InfiniteRowModelModule,
  NumberFilterModule,
  RowSelectionModule,
  TextFilterModule,
]);

/** The same application with AG Grid in place of its own table. */
@Component({
  selector: 'bench-root',
  imports: [AgGridAngular],
  templateUrl: './ag.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Ag {
  protected readonly rows = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
  protected readonly columns = [{ field: 'name' as const }];
}

bootstrapApplication(Ag, { providers: [provideZonelessChangeDetection()] }).catch((error: unknown) => console.error(error));

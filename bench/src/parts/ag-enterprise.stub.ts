import type { GridOptions } from 'ag-grid-community';
import type { Page, Question } from '../app/connection';
import type { Row } from '../app/data';

/**
 * A run without AG Grid Enterprise: nothing of it is loaded, and a server's list is read by the Community edition's infinite row
 * model.
 */
export const serverSideOptions: ((read: (question: Question) => Promise<Page>) => GridOptions<Row>) | null = null;

import { Injectable } from '@angular/core';
import { tableSource } from '@naswerks/ui-kit/table/source';
import { demoRecords, serverDelay, sortRows, type DemoRecord } from './table-data';

const RECORDS = demoRecords(5000);

/**
 * The plain list's source, kept by the application rather than the page, so the page destroyed and drawn again finds its rows,
 * its open rows and its scroll. Page 4 fails the first time it is asked for. `?delay=0` answers at once (a script that loads all
 * 5,000 rows).
 */
@Injectable({ providedIn: 'root' })
export class PlainList {
  private failedOnce = false;
  private readonly delay = new URLSearchParams(globalThis.location?.search ?? '').get('delay') === '0' ? 0 : 150;

  readonly list = tableSource<DemoRecord>({
    key: (row) => row.id,
    pageSize: 25,
    maxCount: 100,
    mode: 'append',
    load: async ({ start, count, sort, signal }) => {
      await serverDelay(signal, this.delay);
      if (start === 75 && !this.failedOnce) {
        this.failedOnce = true;
        throw new Error('Page 4 could not be read');
      }
      const rows = sortRows(RECORDS, sort);
      return { rows: rows.slice(start, start + count), total: rows.length };
    },
  });
}

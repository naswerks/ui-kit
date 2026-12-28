import type { ComponentFixture } from '@angular/core/testing';
import { localRows, tableSource, type NasTableOptions, type NasTableRequest, type NasTableSource } from '@naswerks/ui-kit/table/source';

/** A row of the table specs: a person with a status and a team. */
export interface TestPerson {
  readonly id: string;
  readonly name: string;
  readonly status: 'active' | 'away';
  readonly team: string;
}

/** `count` people, their names and statuses made up from their place. */
export function testPeople(count: number, from = 0): TestPerson[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${from + i}`,
    name: `Person ${from + i}`,
    status: (from + i) % 3 === 0 ? 'away' : 'active',
    team: ['North', 'South', 'East'][(from + i) % 3]!,
  }));
}

/**
 * A source over people held in memory, answering at once through `localRows`: the request asked, the answer the page of the people
 * the filter (a name's part, or a record of one value per column) keeps, in the request's sort. `requests` records every request;
 * `fail(start)` makes the next request from that start fail.
 */
export function memorySource<F = unknown>(
  people: readonly TestPerson[],
  options: Partial<NasTableOptions<TestPerson, string, F>> = {},
): {
  source: NasTableSource<TestPerson, string, F>;
  requests: NasTableRequest<F, string>[];
  fail: (start: number) => void;
} {
  const requests: NasTableRequest<F, string>[] = [];
  const failing = new Set<number>();
  const answer = localRows<TestPerson, F>(people, {
    filter: (p, filter) => {
      if (typeof filter === 'string') return p.name.toLowerCase().includes(filter.toLowerCase());
      if (typeof filter === 'object')
        return Object.entries(filter as Record<string, unknown>).every(
          ([key, value]) => String(p[key as keyof TestPerson]) === String(value),
        );
      return true;
    },
  });
  const source = tableSource<TestPerson, string, F>({
    key: (row) => row.id,
    pageSize: 10,
    load: (request) => {
      requests.push(request);
      if (failing.has(request.start)) {
        failing.delete(request.start);
        return Promise.reject(new Error(`rows from ${request.start} could not be read`));
      }
      return answer(request);
    },
    ...options,
  });
  return { source, requests, fail: (start) => failing.add(start) };
}

/** Lets every answer land and every render follow it. */
export async function settleTable(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise<void>((done) => setTimeout(done, 0));
  }
  fixture.detectChanges();
}

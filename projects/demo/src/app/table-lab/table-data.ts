import type { NasTableSortKey } from '@naswerks/ui-kit/table/source';

/** A record of the demo's lists: made-up people, statuses and dates, the same on every run. */
export interface DemoRecord {
  readonly id: string;
  readonly name: string;
  readonly status: 'Open' | 'Waiting' | 'Done';
  readonly team: 'North' | 'South' | 'East' | 'West';
  readonly owner: string;
  readonly created: string;
  readonly due: string;
  readonly description: string;
  readonly starred: boolean;
}

const FIRST = ['Ada', 'Ben', 'Cleo', 'Dev', 'Eli', 'Faye', 'Gus', 'Hana', 'Ivo', 'Juno', 'Kai', 'Lia', 'Max', 'Nia', 'Otto', 'Pia'];
const LAST = ['Park', 'Ortiz', 'Varga', 'Lund', 'Moss', 'Reyes', 'Holm', 'Tan', 'Weber', 'Shaw', 'Novak', 'Quinn'];
const THINGS = ['Invoice', 'Order', 'Request', 'Report', 'Visit', 'Delivery', 'Repair', 'Review'];
const STATUSES = ['Open', 'Waiting', 'Done'] as const;
const TEAMS = ['North', 'South', 'East', 'West'] as const;
const DESCRIPTIONS = [
  'Short note.',
  'Waiting on the supplier to confirm the second delivery window before anything moves.',
  'Checked twice; the figures match the last quarter, and the totals carry over to the next sheet without a change.',
  'Call back after lunch.',
];

/** A person's name from a place in the list. */
export const personOf = (i: number): string => `${FIRST[i % FIRST.length]} ${LAST[(i * 7) % LAST.length]}`;

/** A day of the year 2026, as `YYYY-MM-DD`, from a place in the list. */
const dayOf = (i: number): string => {
  const date = new Date(Date.UTC(2026, 0, 1 + (i % 360)));
  return date.toISOString().slice(0, 10);
};

/** `count` records, the same on every run. */
export function demoRecords(count: number): DemoRecord[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `r${i + 1}`,
    name: `${THINGS[i % THINGS.length]} ${String(i + 1).padStart(4, '0')}`,
    status: STATUSES[(i * 5) % 3]!,
    team: TEAMS[(i * 3) % 4]!,
    owner: personOf(i * 11),
    created: dayOf(i * 13),
    due: dayOf(i * 13 + 30),
    description: DESCRIPTIONS[i % DESCRIPTIONS.length]!,
    starred: i % 9 === 0,
  }));
}

/** Rows in the order a sort asks for, the first key first. */
export function sortRows<T>(rows: readonly T[], sort: readonly NasTableSortKey[]): T[] {
  if (sort.length === 0) return [...rows];
  return [...rows].sort((a, b) => {
    for (const { key, dir } of sort) {
      const x = String((a as Record<string, unknown>)[key]);
      const y = String((b as Record<string, unknown>)[key]);
      if (x !== y) return x.localeCompare(y, 'en', { numeric: true }) * (dir === 'asc' ? 1 : -1);
    }
    return 0;
  });
}

/** Waits as a server would, and gives up as soon as the request is aborted. */
export function serverDelay(signal: AbortSignal, ms = 150): Promise<void> {
  return new Promise((done, fail) => {
    if (signal.aborted) return fail(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(done, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        fail(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

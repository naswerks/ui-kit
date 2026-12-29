import type { Row } from './data';

/** What the runner asks of whichever grid is on the page. Each grid fills it in as it is made. */
export interface Handle {
  /** Sorts the list by one column. */
  sort(key: string, dir: 'asc' | 'desc'): void;
  /** Keeps the rows whose column holds a text (rows the page holds) or equals it (a server's list). */
  filter(key: string, text: string): void;
  /** Puts one changed row in. */
  update(row: Row): void;
  /** Puts many changed rows in with one call; `null` where the grid has no such call. */
  updateAll: ((rows: readonly Row[]) => void) | null;
  /** Puts in one changed row of a stream of them, the way the grid's makers advise for many a second. */
  stream(row: Row): void;
  /** The ids of the rows the grid holds, in the list's order. */
  ids(): string[];
}

const none = (): never => {
  throw new Error('No grid is on the page.');
};

export const handle: Handle = { sort: none, filter: none, update: none, updateAll: null, stream: none, ids: none };

export function setHandle(next: Partial<Handle>): void {
  Object.assign(handle, next);
}

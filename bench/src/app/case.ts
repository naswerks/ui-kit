import { signal, type Type } from '@angular/core';

/**
 * What the page draws, read from its address: `?grid=kit&list=rows&rows=100000&columns=6`. The runner opens one address for each
 * run, so a run never carries anything over from the one before.
 */
export interface Case {
  /** The kit's table, or AG Grid. */
  readonly grid: 'kit' | 'ag';
  /** Rows the page holds in an array, or a list a GraphQL server pages. */
  readonly list: 'rows' | 'server';
  /** How many rows the page holds. */
  readonly rows: number;
  readonly columns: number;
  /** Plain values in the cells, an Angular component in two of the columns, or a select of the kit in four of them. */
  readonly cells: 'text' | 'components' | 'selects';
  /** Every row 48 px tall, or rows of three heights. */
  readonly heights: 1 | 3;
  /** The kit's table with its virtual rows, or with every row drawn. */
  readonly windowed: boolean;
  /** The GraphQL server's address. */
  readonly api: string;
  readonly paging: 'offset' | 'cursor';
  /** How long a server's list waits for a scroll to stop before it loads, in milliseconds. */
  readonly wait: number;
  /** The most blocks of rows a server's list keeps; 0 keeps them all. */
  readonly limit: number;
  /** A license key for AG Grid Enterprise, in a run that loads it; empty for its trial mode. */
  readonly license: string;
}

const asked = new URLSearchParams(location.search);

function count(name: string, otherwise: number): number {
  const value = Number(asked.get(name) ?? otherwise);
  return Number.isFinite(value) && value >= 0 ? Math.floor(value) : otherwise;
}

export const CASE: Case = {
  grid: asked.get('grid') === 'ag' ? 'ag' : 'kit',
  list: asked.get('list') === 'server' ? 'server' : 'rows',
  rows: count('rows', 5000),
  columns: Math.max(1, count('columns', 6)),
  cells: asked.get('cells') === 'components' ? 'components' : asked.get('cells') === 'selects' ? 'selects' : 'text',
  heights: asked.get('heights') === '3' ? 3 : 1,
  windowed: asked.get('window') !== 'off',
  api: asked.get('api') ?? '',
  paging: asked.get('paging') === 'cursor' ? 'cursor' : 'offset',
  wait: count('wait', 100),
  limit: count('limit', 0),
  license: asked.get('license') ?? '',
};

/** The grid on the page: none until the runner mounts one, so the time of the first draw is the grid's alone. */
export const shown = signal<Type<unknown> | null>(null);

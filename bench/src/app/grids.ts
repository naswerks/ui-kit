import type { Type } from '@angular/core';
import type { Case } from './case';

/**
 * The component that draws a case, loaded by itself: a page that draws the kit's table never loads AG Grid's code, and the other
 * way round. A part the kit under test lacks answers the page that says so.
 */
export async function gridFor(spec: Case): Promise<Type<unknown>> {
  if (spec.grid === 'ag') return spec.list === 'server' ? (await import('./ag-server')).AgServer : (await import('./ag-rows')).AgRows;
  if (spec.list === 'server') {
    if (spec.paging === 'cursor') return (await import('./kit-append')).KitAppend;
    return (await import('@parts/blocks')).KitBlocks ?? (await import('./missing')).Missing;
  }
  if (!spec.windowed) return (await import('./kit-every-row')).KitEveryRow;
  if (spec.cells === 'components') return (await import('./kit-cells')).KitCells;
  const wide = spec.columns > 6 ? (await import('@parts/virtual-columns')).KitWide : null;
  return wide ?? (await import('./kit-rows')).KitRows;
}

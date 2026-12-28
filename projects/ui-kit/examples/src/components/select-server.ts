import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { NasOption, NasSuggest } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

const FIRST = ['Alder', 'Birch', 'Cedar', 'Elm', 'Hazel', 'Juniper', 'Linden', 'Maple', 'Rowan', 'Willow'];
const SECOND = ['Bakery', 'Books', 'Cycles', 'Dental', 'Films', 'Garden', 'Hotel', 'Legal', 'Motors', 'Studio'];
const CUSTOMERS: readonly NasOption<number>[] = FIRST.flatMap((first, i) =>
  SECOND.map((second, j) => ({ value: 1000 + i * 10 + j, label: `${first} ${second}` })),
);

/** One customer out of many, asked of a server as the list opens and as you type; the one already picked shows its name at once. */
@Component({
  selector: 'nas-example-select-server',
  imports: [NasSelect],
  templateUrl: './select-server.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleSelectServer {
  protected readonly customer = signal<number | null>(1053);
  /** What the page knows of the stored customer, before any answer of the server's holds it. */
  protected readonly known: readonly NasOption<number>[] = [{ value: 1053, label: 'Juniper Dental' }];

  /** Stands in for a server: answers the first ten matches after a short wait, unless the ask is let go first. */
  protected readonly suggest: NasSuggest<number> = (text, signal) =>
    new Promise<readonly NasOption<number>[]>((answer, refuse) => {
      const timer = setTimeout(() => {
        const words = text.trim().toLowerCase();
        answer(CUSTOMERS.filter((customer) => customer.label.toLowerCase().includes(words)).slice(0, 10));
      }, 400);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        refuse(signal.reason);
      });
    });
}

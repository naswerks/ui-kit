import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { NasOption, NasSuggest } from '@naswerks/ui-kit/forms/common';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';

const PEOPLE = ['Ada Brook', 'Ben Okafor', 'Chloe Varga', 'Dev Malhotra', 'Elena Sato', 'Felix Moreau', 'Grace Lindqvist', 'Hugo Silva'];
const idOf = (name: string) => name.toLowerCase().replace(' ', '-');

/** People picked by searching a server: the ones already picked show their names at once, whatever was searched last. */
@Component({
  selector: 'nas-example-multi-select-server',
  imports: [NasMultiSelect],
  templateUrl: './multi-select-server.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleMultiSelectServer {
  protected readonly invited = signal<readonly string[]>(['hugo-silva']);
  /** What the page knows of the stored picks, before any answer of the server's holds them. */
  protected readonly known: readonly NasOption<string>[] = [{ value: 'hugo-silva', label: 'Hugo Silva' }];

  /** Stands in for a server: answers the first five matches after a short wait, unless the ask is let go first. */
  protected readonly suggest: NasSuggest = (text, signal) =>
    new Promise<readonly NasOption<string>[]>((answer, refuse) => {
      const timer = setTimeout(() => {
        const words = text.trim().toLowerCase();
        const matches = PEOPLE.filter((name) => name.toLowerCase().includes(words)).slice(0, 5);
        answer(matches.map((name) => ({ value: idOf(name), label: name })));
      }, 400);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        refuse(signal.reason);
      });
    });
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasCombobox, type NasSuggest } from '@naswerks/ui-kit/forms/combobox';

const PEOPLE = ['Ada Brook', 'Ben Okafor', 'Chloe Varga', 'Dev Malhotra', 'Elena Sato', 'Felix Moreau', 'Grace Lindqvist'];

/** An autocomplete: the people who match what you type, asked of a server a moment after you stop typing. */
@Component({
  selector: 'nas-example-combobox-people',
  imports: [NasCombobox],
  templateUrl: './combobox-people.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleComboboxPeople {
  protected readonly person = signal('');

  /** Stands in for a server: answers after a short wait, unless the ask is let go first. */
  protected readonly suggest: NasSuggest = (text, signal) =>
    new Promise<readonly NasOption<string>[]>((answer, refuse) => {
      const timer = setTimeout(() => {
        const words = text.trim().toLowerCase();
        answer(PEOPLE.filter((name) => name.toLowerCase().includes(words)).map((name) => ({ value: name, label: name })));
      }, 400);
      signal.addEventListener('abort', () => {
        clearTimeout(timer);
        refuse(signal.reason);
      });
    });
}

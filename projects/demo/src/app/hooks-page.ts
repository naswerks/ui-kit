import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { NasCopyButton, NasPageHeader, NasPagination } from '@naswerks/ui-kit';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';

/** Parts with their test ids set, where a browser measures that each id sits on an element with a size. */
@Component({
  selector: 'demo-hooks-page',
  imports: [NasCopyButton, NasMenu, NasMultiSelect, NasPageHeader, NasPagination, NasSelect],
  templateUrl: './hooks-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HooksPage {
  protected readonly options: NasOption<string>[] = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
    { value: 'east', label: 'East' },
  ];
  protected readonly region = signal<string | null>('north');
  protected readonly regions = signal<readonly string[]>(['north']);
}

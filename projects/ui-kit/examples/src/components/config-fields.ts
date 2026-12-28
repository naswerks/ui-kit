import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasConfigField, type NasConfigFieldModel } from '@naswerks/ui-kit/forms/config-field';

/** One config field of each kind. */
@Component({
  selector: 'nas-example-config-fields',
  imports: [NasConfigField],
  templateUrl: './config-fields.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleConfigFields {
  protected readonly fields: readonly NasConfigFieldModel[] = [
    {
      name: 'region',
      label: 'Region',
      kind: 'choice',
      value: 'north',
      choices: [
        { value: 'north', label: 'North' },
        { value: 'south', label: 'South' },
      ],
      required: true,
    },
    { name: 'archive', label: 'Archive old items', kind: 'flag', value: true },
    {
      name: 'pageSize',
      label: 'Page size',
      kind: 'integer',
      value: 50,
      min: 10,
      max: 200,
      unit: 'rows',
      hint: 'How many rows a page shows.',
    },
    { name: 'title', label: 'Title', kind: 'text', value: 'Monthly summary' },
  ];
}

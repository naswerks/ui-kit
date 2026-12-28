import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { provideUiKit } from '@naswerks/ui-kit';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

/** A select made smaller, with a smaller list. */
@Component({
  selector: 'nas-example-guide-recipes-compact',
  imports: [NasSelect],
  providers: [
    provideUiKit({
      looks: { listPanel: 'block max-h-60 w-full overflow-y-auto rounded-box border border-base-300 bg-base-100 p-1 text-xs shadow-xl' },
    }),
  ],
  host: { style: '--size-field: 0.2rem' },
  templateUrl: './guide-recipes-compact.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideRecipesCompact {
  protected readonly regions = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
  ];
  protected readonly region = signal<string | null>(null);
}

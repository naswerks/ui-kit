import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, min, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** Inputs with a prefix, a suffix and a button inside their box. */
@Component({
  selector: 'nas-example-guide-forms-affixes',
  imports: [FormField, NasField, NasFieldInput],
  templateUrl: './guide-forms-affixes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideFormsAffixes {
  protected readonly shown = signal(false);
  protected readonly model = signal<{ shop: string; weight: number | null; password: string }>({ shop: '', weight: null, password: '' });
  protected readonly parcel = form(
    this.model,
    (path) => {
      required(path.shop);
      required(path.weight);
      min(path.weight, 1);
      required(path.password);
    },
    { name: 'parcel' },
  );
}

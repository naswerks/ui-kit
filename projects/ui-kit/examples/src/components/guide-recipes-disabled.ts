import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NasTooltip } from '@naswerks/ui-kit';

/** A button that says why it does nothing, to a keyboard user too. */
@Component({
  selector: 'nas-example-guide-recipes-disabled',
  imports: [NasTooltip],
  templateUrl: './guide-recipes-disabled.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideRecipesDisabled {
  /** The user may delete. @default false */
  readonly canDelete = input(false);
  /** The user clicked Delete, and may. */
  readonly removed = output<void>();

  protected press(): void {
    if (this.canDelete()) this.removed.emit();
  }
}

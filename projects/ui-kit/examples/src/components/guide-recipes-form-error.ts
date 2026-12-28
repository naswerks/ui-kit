import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { NasAlertBanner, NasAriaIds } from '@naswerks/ui-kit';

/** A form that says what is wrong with it at its top. */
@Component({
  selector: 'nas-example-guide-recipes-form-error',
  imports: [NasAlertBanner, NasAriaIds],
  templateUrl: './guide-recipes-form-error.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideRecipesFormError {
  protected readonly name = signal('');
  private readonly submitted = signal(false);
  protected readonly failure = computed(() =>
    this.submitted() && !this.name().trim() ? 'Give the report a name before you save it' : null,
  );

  protected save(event: Event): void {
    event.preventDefault();
    this.submitted.set(true);
  }
}

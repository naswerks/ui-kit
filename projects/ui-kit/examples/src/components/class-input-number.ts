import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form, max, min, required } from '@angular/forms/signals';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';

/** A native number input between a minus and a plus button, in a field of a signal form. */
@Component({
  selector: 'nas-example-class-input-number',
  imports: [FormField, NasField, NasFieldInput],
  templateUrl: './class-input-number.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassInputNumber {
  protected readonly model = signal<{ guests: number | null }>({ guests: 2 });
  protected readonly booking = form(
    this.model,
    (path) => {
      required(path.guests);
      min(path.guests, 1);
      max(path.guests, 12);
    },
    { name: 'booking' },
  );

  /** Changes the value by one step, as the arrow keys do, and tells the form. */
  protected step(box: HTMLInputElement, by: 1 | -1): void {
    if (by === 1) box.stepUp();
    else box.stepDown();
    box.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

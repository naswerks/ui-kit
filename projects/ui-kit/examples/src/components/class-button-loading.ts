import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NasToast } from '@naswerks/ui-kit';

/** A daisyUI button that shows a spinner and ignores clicks while it saves. */
@Component({
  selector: 'nas-example-class-button-loading',
  templateUrl: './class-button-loading.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassButtonLoading {
  private readonly toast = inject(NasToast);
  protected readonly busy = signal(false);

  protected async save(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await this.send();
      this.toast.success('Saved');
    } catch {
      this.toast.error('It could not be saved. Try again.');
    } finally {
      this.busy.set(false);
    }
  }

  /** Stands in for a request to your server. */
  private send(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

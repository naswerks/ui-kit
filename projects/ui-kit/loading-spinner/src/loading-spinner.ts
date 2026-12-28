import { ChangeDetectionStrategy, Component, afterRenderEffect, booleanAttribute, input, signal } from '@angular/core';
import { NasTestId, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';

/** How long the status is on the page before its word arrives, so a screen reader hears it as new, in milliseconds. */
const SAID_AFTER_MS = 100;

/**
 * A centered spinner for content that is still loading.
 *
 * A block of its own; not loading, no box at all. A screen reader hears the
 * kit's word for loading from a status beside the drawing, which is on the page before the word is: a status says only what changes
 * in it. A wait that is over in a moment is never said. What came of the wait is the page's to say.
 */
@Component({
  selector: 'nas-loading-spinner',
  imports: [NasTestId],
  templateUrl: './loading-spinner.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.block]': 'loading()', '[class.contents]': '!loading()' },
})
export class NasLoadingSpinner {
  /** Shows the spinner. @default false */
  readonly loading = input(false, { transform: booleanAttribute });
  /** The test ID. @default null */
  readonly testId = input<string | null>(null);

  private readonly label = injectWords('loadingSpinner', { label: 'Loading' }).label;
  protected readonly said = signal('');

  constructor() {
    // After the render that put the status on the page, in a browser only.
    afterRenderEffect((onCleanup) => {
      if (!this.loading()) return;
      const timer = setTimeout(() => this.said.set(this.label), SAID_AFTER_MS);
      onCleanup(() => {
        clearTimeout(timer);
        this.said.set('');
      });
    });
  }
}

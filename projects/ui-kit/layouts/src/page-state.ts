import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input, output } from '@angular/core';
import { NasAlertBanner } from '@naswerks/ui-kit/alert-banner';
import { NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasEmptyState } from '@naswerks/ui-kit/empty-state';
import { NasLoadingSpinner } from '@naswerks/ui-kit/loading-spinner';
import { NasMessageFrame } from './message-frame';

/** The states of a page. */
export type NasPageStateArm = 'content' | 'loading' | 'error' | 'empty' | 'denied';

/** What you know about the page's data. */
export interface NasPageStateFacts {
  /** Whether there is data to show. */
  readonly hasData: boolean;
  /** Whether the data is loading. */
  readonly loading: boolean;
  /** The error message, or true if loading failed. */
  readonly error?: string | boolean | null;
  /** Whether the user has no access. */
  readonly denied?: boolean;
  /** Whether the data has loaded at least once. */
  readonly answered?: boolean;
}

/** Returns which state a page should show. */
export function pageStateOf(facts: NasPageStateFacts): NasPageStateArm {
  if (facts.denied) return 'denied';
  if (facts.hasData) return 'content';
  if (facts.loading) return 'loading';
  if (facts.error) return 'error';
  if (facts.answered === false) return 'loading';
  return 'empty';
}

/**
 * Shows your content, or a loading, error, empty or no-access message.
 *
 * Data already shown wins over a refetch, which
 * is quiet. A page that draws an arm of its own reads `arm`, or `pageStateOf` with the same facts.
 */
@Component({
  selector: 'nas-page-state',
  imports: [NasAlertBanner, NasEmptyState, NasLoadingSpinner, NasMessageFrame, NasTestId],
  templateUrl: './page-state.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', '[attr.data-state]': 'arm()' },
})
export class NasPageState {
  /** Whether there is data to show. @default false */
  readonly hasData = input(false, { transform: booleanAttribute });
  /** Whether the data is loading. @default false */
  readonly loading = input(false, { transform: booleanAttribute });
  /** The error message, if loading failed. @default null */
  readonly error = input<string | null>(null);
  /** Whether the user has no access. @default false */
  readonly denied = input(false, { transform: booleanAttribute });
  /** Whether the data has loaded at least once. @default true */
  readonly answered = input(true, { transform: booleanAttribute });
  /** The text of the empty state. @default null */
  readonly emptyText = input<string | null>(null);
  /** The text of the no-access state. @default null */
  readonly deniedText = input<string | null>(null);
  /**
   * The test ID. The states are `{id}-loading`, `{id}-error`, `{id}-empty` and `{id}-denied`. Retry is `{id}-error-retry`.
   * @default null
   */
  readonly testId = input<string | null>(null);
  /** The user clicked Retry. */
  readonly retry = output<void>();

  protected readonly words = injectWords('pageState', {
    loading: 'Loading',
    empty: 'Nothing here yet',
    denied: "You don't have access to this page",
    retry: 'Retry',
  });
  /** The state on screen. */
  readonly arm = computed(() =>
    pageStateOf({
      hasData: this.hasData(),
      loading: this.loading(),
      error: this.error(),
      denied: this.denied(),
      answered: this.answered(),
    }),
  );
  protected readonly idOf = (arm: string) => testIdOf(this.testId(), arm);
}

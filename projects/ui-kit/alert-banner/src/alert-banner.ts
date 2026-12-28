import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { NasGlyph, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasFloating } from '@naswerks/ui-kit/floating';

/** The type of alert. */
export type NasAlertKind = 'error' | 'warning' | 'info' | 'success';

/** Where the alert is shown. */
export type NasAlertLook = 'page' | 'site';

const ALERT_CLASS: Readonly<Record<NasAlertKind, string>> = {
  error: 'alert-error',
  warning: 'alert-warning',
  info: 'alert-info',
  success: 'alert-success',
};

/**
 * Each look's box: whole literals, so the stylesheet build sees every one. A site banner sits on the stacking scale level with the
 * menus and the toasts, over the dock, so a tooltip on its button still draws over it.
 */
const LOOK_CLASS: Readonly<Record<NasAlertLook, string>> = {
  page: '',
  site: 'fixed inset-x-0 top-0 z-(--nas-z-menu) rounded-none shadow-lg',
};

/**
 * Shows a message on the page, with optional details and buttons.
 *
 * It speaks
 * for itself to a screen reader: an error is an `alert` (said at once), a warning, a note or a success a `status` (said when the
 * reader is free). No message, no box at all.
 *
 * Two looks: a page banner in the page's flow (a block of its own, so a margin its use writes behaves), and a site banner across
 * the top of the screen (`look="site"`, one action), which stays usable over an open modal dialog: the kit moves it into the
 * topmost one while one is open.
 */
@Component({
  selector: 'nas-alert-banner',
  imports: [NasGlyph, NasTestId],
  templateUrl: './alert-banner.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.role]': 'role()',
    '[attr.hidden]': 'message() ? null : ""',
    '[attr.data-look]': 'siteLook()',
  },
})
export class NasAlertBanner {
  /** The message. The alert is hidden without one. @default null */
  readonly message = input<string | null>(null);
  /** The type: error, warning, info or success. @default 'error' */
  readonly kind = input<NasAlertKind>('error');
  /** Shows it in the page (`page`) or across the top of the app (`site`). @default 'page' */
  readonly look = input<NasAlertLook>('page');
  /** Shows a Retry button. @default false */
  readonly retryable = input(false, { transform: booleanAttribute });
  /** The text of the Retry button. @default null */
  readonly actionLabel = input<string | null>(null);
  /** Shows a close button. Clear the message when `dismiss` fires. @default false */
  readonly closable = input(false, { transform: booleanAttribute });
  /** The test ID. The buttons are `{id}-retry` and `{id}-close`. @default null */
  readonly testId = input<string | null>(null);
  /** The user clicked Retry. */
  readonly retry = output<void>();
  /** The user clicked the close button. */
  readonly dismiss = output<void>();

  private readonly words = injectWords('alert', { retry: 'Retry', close: 'Close' });
  protected readonly alertClass = computed(() => `${ALERT_CLASS[this.kind()]} ${LOOK_CLASS[this.look()]}`.trim());
  protected readonly role = computed(() => (this.kind() === 'error' ? 'alert' : 'status'));
  /** A site banner says so on its host (`data-look="site"`); a page banner carries nothing new. */
  protected readonly siteLook = computed(() => (this.look() === 'site' ? 'site' : null));
  protected readonly retryWords = computed(() => this.actionLabel() ?? this.words.retry);
  protected readonly closeWords = this.words.close;
  protected readonly retryId = computed(() => testIdOf(this.testId(), 'retry'));
  protected readonly closeId = computed(() => testIdOf(this.testId(), 'close'));

  constructor() {
    // A site banner follows the topmost open modal dialog, in a browser, from its first render.
    const floating = inject(NasFloating);
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let stop: (() => void) | null = null;
    let rendered = false;
    afterNextRender(() => {
      rendered = true;
      if (this.look() === 'site') stop = floating.follow(host);
    });
    effect(() => {
      const site = this.look() === 'site';
      if (!rendered) return;
      if (site && !stop) stop = floating.follow(host);
      if (!site && stop) {
        stop();
        stop = null;
      }
    });
    inject(DestroyRef).onDestroy(() => stop?.());
  }
}

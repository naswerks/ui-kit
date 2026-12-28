import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { NasGlyph, NasTestId, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasFloating, NasLiveRegion } from '@naswerks/ui-kit/floating';
import { NasToast, TOAST_WORDS, type NasShownToast, type NasToastKind } from './toast';

/** A toast's alert color by kind: whole literals, so the stylesheet build sees every one. A waiting toast is a note. */
const KIND_CLASS: Readonly<Record<NasToastKind, string>> = {
  info: 'alert-info',
  success: 'alert-success',
  warning: 'alert-warning',
  error: 'alert-error',
  waiting: 'alert-info',
};

/**
 * Shows the toasts. Add it once to your app, unless you use the app shell.
 *
 * Placed once in the page from the application's start (the kit's
 * shell draws it). While a modal dialog is open it sits inside the topmost one, so a toast there can be pressed, hovered, focused
 * and read; its words are said through that dialog's live region, else its own.
 */
@Component({
  selector: 'nas-toast-host',
  imports: [NasGlyph, NasLiveRegion, NasTestId],
  templateUrl: './toast-host.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
})
export class NasToastHost {
  /** The test ID of the list of toasts. @default null */
  readonly testId = input<string | null>(null);

  protected readonly service = inject(NasToast);
  protected readonly words = injectWords('toast', TOAST_WORDS);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly floating = inject(NasFloating);
  /** What is on each toast: the pointer, focus, or both. Its time runs again only once neither is. */
  private readonly holders = new WeakMap<Element, Set<'pointer' | 'focus'>>();

  constructor() {
    const detach = this.service.attach({
      announce: (words, assertive) => this.floating.announce(words, assertive, this.host.querySelector('[data-part="live-region"]')),
    });
    // In a browser, after the first render: the host follows the topmost open modal dialog.
    let stop: (() => void) | null = null;
    afterNextRender(() => (stop = this.floating.follow(this.host)));
    inject(DestroyRef).onDestroy(() => {
      stop?.();
      detach();
    });
  }

  protected kindClass(toast: NasShownToast): string {
    return KIND_CLASS[toast.kind];
  }

  protected idOf(toast: NasShownToast, piece: string): string | null {
    return testIdOf(toast.testId ?? null, piece);
  }

  protected runAction(toast: NasShownToast): void {
    toast.action?.run();
  }

  protected onPress(toast: NasShownToast): void {
    toast.press?.();
  }

  /** The pointer or focus came onto a toast, or left it. */
  protected hold(toast: NasShownToast, event: Event, by: 'pointer' | 'focus', on: boolean): void {
    const box = event.currentTarget as Element;
    const holders = this.holders.get(box) ?? new Set<'pointer' | 'focus'>();
    if (on) holders.add(by);
    else holders.delete(by);
    this.holders.set(box, holders);
    this.service.hold(toast.id, holders.size > 0);
  }

  /** Focus left the toast, unless it moved inside it, or the whole window lost it and the toast still has the page's focus. */
  protected onFocusOut(toast: NasShownToast, event: FocusEvent): void {
    const box = event.currentTarget as Element;
    const next = event.relatedTarget;
    if ((next instanceof Node && box.contains(next)) || box.contains(box.ownerDocument.activeElement)) return;
    this.hold(toast, event, 'focus', false);
  }
}

import { ChangeDetectionStrategy, Component, ElementRef, booleanAttribute, computed, input, output, viewChild } from '@angular/core';
import { NasAriaIds, NasTestId, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { ɵDialogState as DialogState } from '@naswerks/ui-kit/dialog';
import { NasLiveRegion } from '@naswerks/ui-kit/floating';
import { NasModalBand, type NasHeadingLevel } from '@naswerks/ui-kit/modal-band';

/** The width of a side panel. The default is `md`. */
export type NasSidePanelWidth = 'sm' | 'md' | 'lg' | 'xl';

/**
 * A side panel's width as a class: whole literals under a name the class list reads, so a host's stylesheet holds every one. Each
 * is the host's `--nas-side-panel-width` where one is set, and its own width otherwise. Below `md` it is a sheet at the screen's
 * foot.
 */
const WIDTH_CLASS: Readonly<Record<NasSidePanelWidth, string>> = {
  sm: 'w-[var(--nas-side-panel-width,20rem)]',
  md: 'w-[var(--nas-side-panel-width,24rem)]',
  lg: 'w-[var(--nas-side-panel-width,32rem)]',
  xl: 'w-[var(--nas-side-panel-width,40rem)]',
};

/**
 * A panel along the side of the screen.
 *
 * It is the
 * browser's own `<dialog>` at the screen's start or end edge, opened modal (the page behind it inert, focus kept inside and handed
 * back, Escape and the backdrop close it) or not (`modal="false"`: the page stays usable, and Escape closes the panel while focus
 * is inside it). Its header is the modal band (the heading it is named by, `[panel-icon]`, `[panel-badges]`, its own buttons
 * `[panel-header-actions]`, the close mark), the body scrolls, and its acts (`[panel-actions]`) sit at its foot. A dialog opened from the panel opens over it. On a phone it is a
 * sheet at the screen's foot.
 *
 * It opens one way: `open` (read-only), `show()` and `close()`, with the `opened` and `closed` outputs.
 */
@Component({
  selector: 'nas-side-panel',
  imports: [NasAriaIds, NasLiveRegion, NasModalBand, NasTestId],
  templateUrl: './side-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasSidePanel {
  /** The heading. */
  readonly heading = input.required<string>();
  /** Extra text next to the heading. @default null */
  readonly context = input<string | null>(null);
  /** The heading level. @default 2 */
  readonly level = input<NasHeadingLevel>(2);
  /** Which side it opens on: `start` or `end`. @default 'end' */
  readonly side = input<'start' | 'end'>('end');
  /** The width. Set `--nas-side-panel-width` on the panel for a width of your own, such as `40%`. @default 'md' */
  readonly width = input<NasSidePanelWidth>('md');
  /** Whether it blocks the page behind it. @default true */
  readonly modal = input(true, { transform: booleanAttribute });
  /** The test ID. The heading is `{id}-title` and the close button is `{id}-close`. @default null */
  readonly testId = input<string | null>(null);
  /** The panel opened. */
  readonly opened = output<void>();
  /** The panel closed. */
  readonly closed = output<void>();

  private readonly state = new DialogState(this.opened, this.closed);
  /** Whether the panel is open. */
  readonly open = this.state.open;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly words = injectWords('dialog', { close: 'Close' });
  protected readonly widthClass = computed(() => WIDTH_CLASS[this.width()]);

  /** Opens the panel. */
  show(): void {
    this.state.show(this.dialog().nativeElement, this.modal());
  }

  /** Closes the panel. */
  close(): void {
    this.dialog().nativeElement.close();
  }

  protected onClosed(): void {
    this.state.onClose(this.dialog().nativeElement);
  }
}

import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { addAriaIds, NasGlyph, NasIds, NasTestId, removeAriaIds, testIdOf, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';
import { NasTooltip } from '@naswerks/ui-kit/tooltip';

/** What a band may head: the browser's own dialog, or an element with a dialog's role. */
const DIALOG = 'dialog, [role="dialog"], [role="alertdialog"]';

/** A heading level, from 1 to 6. */
export type NasHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/**
 * The header of a dialog, with an icon, a title and a close button.
 *
 * The primary role's tint
 * at 10 % with its edge at 20 %, one line high. `[band-badges]` projects a kind or a version beside the title, and
 * `[band-actions]` buttons at the end of the line, before the close button.
 *
 * The title is a heading at `level` (an `h3` unless the dialog around it says otherwise) with an id of its own (`headingId`). The
 * band names the dialog it heads by it, a `<dialog>` or an element with a dialog's role, unless that dialog has a name of its own
 * (`aria-label` or `aria-labelledby`), and takes the name back as it leaves. The badges and the context line are no headings; they carry the `data-part`s
 * `band-badges` and `band-context`.
 */
@Component({
  selector: 'nas-modal-band',
  templateUrl: './modal-band.html',
  imports: [NasGlyph, NasTestId, NasTooltip, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
})
export class NasModalBand {
  /** The title. */
  readonly heading = input.required<string>();
  /** Extra text next to the title. @default null */
  readonly context = input<string | null>(null);
  /** `text` for a name, or `mono` for an ID. @default 'text' */
  readonly contextKind = input<'text' | 'mono'>('text');
  /** The test ID of the dialog. The title is `{id}-title` and the close button is `{id}-close`. @default null */
  readonly testId = input<string | null>(null);
  /** The heading level. @default 3 */
  readonly level = input<NasHeadingLevel>(3);
  /** Disables the close button. @default false */
  readonly dismissDisabled = input(false, { transform: booleanAttribute });
  /** Why the close button is disabled. Shown as a tooltip. @default null */
  readonly dismissReason = input<string | null>(null);
  /** Removes the close button, for a dialog that only its own buttons close. @default false */
  readonly dismissHidden = input(false, { transform: booleanAttribute });
  /** The user clicked the close button. */
  readonly dismiss = output<void>();

  /** The ID of the title. */
  readonly headingId = `${inject(NasIds).next('nas-modal-band')}-title`;

  protected readonly words = injectWords('dialog', { close: 'Close' });
  protected readonly titleId = computed(() => testIdOf(this.testId(), 'title'));
  protected readonly closeId = computed(() => testIdOf(this.testId(), 'close'));

  /** The title's look, one string for whichever level draws it. */
  protected readonly headingClass =
    'm-0 min-w-0 truncate text-base font-semibold max-md:line-clamp-2 max-md:whitespace-normal max-md:break-words';

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let named: Element | null = null;
    // After the render, so a name the page or a part of the kit gives the dialog is already on it. In a browser only.
    afterNextRender(() => {
      const dialog = host.closest(DIALOG);
      if (!dialog || dialog.getAttribute('aria-label') || dialog.getAttribute('aria-labelledby')) return;
      addAriaIds(dialog, 'aria-labelledby', [this.headingId]);
      named = dialog;
    });
    inject(DestroyRef).onDestroy(() => {
      if (named) removeAriaIds(named, 'aria-labelledby', [this.headingId]);
    });
  }
}

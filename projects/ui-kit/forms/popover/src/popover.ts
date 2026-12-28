import { Overlay, type OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { Directive, ElementRef, OnDestroy, TemplateRef, ViewContainerRef, inject, input, output, signal } from '@angular/core';
import { addAriaIds, NAS_UI_KIT, NasIds, ɵinjectLayer as injectLayer } from '@naswerks/ui-kit/core';
import { ɵfollowScroll as followScroll, ɵpanelPositions as panelPositions } from '@naswerks/ui-kit/forms/common';

/**
 * The popover's panel: the list panel's surface, edge and depth, sized by its content. A column: the CDK makes every overlay pane
 * a flex box, which would set a card's heading beside its table.
 */
const POPOVER_PANEL_CLASS = [
  'nas-float',
  'flex-col',
  'rounded-box',
  'border',
  'border-base-300',
  'bg-base-100',
  'p-2',
  'text-start',
  'text-sm',
  'font-normal',
  'normal-case',
  'tracking-normal',
  'text-base-content',
  'shadow-xl',
];

/**
 * Opens a panel with your own content when the button is clicked.
 *
 * The trigger
 * keeps its own look; the panel is the shared panel, opened over everything in the browser's top layer, placed right after the
 * trigger so it stays inside a modal dialog and Tab walks from the trigger into it. A press outside or Escape closes it; Escape
 * hands focus back to the trigger. What opens over it (a dialog, a list, a menu, another popover) has the Escape and the press first.
 *
 * It opens one way: `open` (read-only), told by `nasPopoverOpened` and `nasPopoverClosed`; `show()` opens it and `close(refocus)`
 * closes it, for content that acts and then closes its card.
 */
@Directive({
  selector: '[nasPopover]',
  exportAs: 'nasPopover',
  host: {
    'aria-haspopup': 'dialog',
    '[attr.aria-expanded]': 'open()',
    '(click)': 'toggle()',
  },
})
export class NasPopover implements OnDestroy {
  /** The template with the content. */
  readonly content = input.required<TemplateRef<unknown>>({ alias: 'nasPopover' });
  /** The width, such as `30rem`. Without it, the content decides. @default null */
  readonly width = input<string | null>(null, { alias: 'nasPopoverWidth' });
  /** Which edge of the button the panel lines up with. @default 'start' */
  readonly align = input<'start' | 'end'>('start', { alias: 'nasPopoverAlign' });
  /** Which side it opens on. It moves if there's no room. @default 'below' */
  readonly placement = input<'below' | 'above'>('below', { alias: 'nasPopoverPlacement' });
  /** Extra classes for the panel. @default '' */
  readonly panelClass = input<string>('', { alias: 'nasPopoverPanelClass' });
  /** The panel opened. */
  readonly opened = output<void>({ alias: 'nasPopoverOpened' });
  /** The panel closed. */
  readonly closed = output<void>({ alias: 'nasPopoverClosed' });

  private readonly isShown = signal(false);
  /** Whether the panel is open. */
  readonly open = this.isShown.asReadonly();

  private readonly overlay = inject(Overlay);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly viewContainer = inject(ViewContainerRef);
  private readonly looks = inject(NAS_UI_KIT).looks;
  private readonly triggerId = inject(NasIds).next('nas-popover-trigger');
  private readonly layer = injectLayer();
  private ref: OverlayRef | null = null;
  /** Stops following the page's scrolling: set while the panel is open. */
  private unfollow: (() => void) | null = null;

  protected toggle(): void {
    if (this.isShown()) this.close(true);
    else this.show();
  }

  /** Opens the panel. */
  show(): void {
    if (this.ref) return;
    const position = this.overlay
      .position()
      .flexibleConnectedTo(this.host)
      .withPositions(panelPositions(this.placement(), this.align()))
      .withPopoverLocation('inline')
      .withViewportMargin(8);
    const ref = this.overlay.create({
      positionStrategy: position,
      scrollStrategy: this.overlay.scrollStrategies.reposition(),
      usePopover: true,
      panelClass: [...POPOVER_PANEL_CLASS, ...`${this.looks.floating} ${this.panelClass()}`.split(/\s+/).filter(Boolean)],
      width: this.width() ?? undefined,
      maxWidth: 'calc(100vw - 1rem)',
    });
    // The panel is the dialog its trigger announces (`aria-haspopup="dialog"`), named by the trigger's own words.
    const trigger = this.host.nativeElement;
    if (!trigger.id) trigger.id = this.triggerId;
    ref.overlayElement.setAttribute('role', 'dialog');
    ref.overlayElement.setAttribute('data-part', 'popover-panel');
    addAriaIds(ref.overlayElement, 'aria-labelledby', [trigger.id]);
    ref.attach(new TemplatePortal(this.content(), this.viewContainer));
    // An overlay of the page's own, open under the panel, is not told of a key the CDK gives to the topmost.
    ref.keydownEvents().subscribe((event) => this.layer.hear(event));
    this.ref = ref;
    this.layer.opened({ kind: 'over', panel: ref.overlayElement, opener: trigger, close: (why) => this.close(why === 'escape') });
    this.unfollow = followScroll(
      trigger.ownerDocument,
      () => this.ref,
      () => trigger,
      () => this.close(false),
    );
    this.isShown.set(true);
    this.opened.emit();
  }

  /** Closes the panel. Set `refocus` to return focus to the button. */
  close(refocus: boolean): void {
    if (!this.ref) return;
    this.unfollow?.();
    this.unfollow = null;
    this.ref.dispose();
    this.ref = null;
    this.layer.closed();
    this.isShown.set(false);
    if (refocus) this.host.nativeElement.focus();
    this.closed.emit();
  }

  ngOnDestroy(): void {
    this.unfollow?.();
    this.ref?.dispose();
    this.ref = null;
  }
}

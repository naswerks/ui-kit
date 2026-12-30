import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  NasAriaIds,
  NasTestId,
  testIdOf,
  ɵinjectMovesMenu as injectMovesMenu,
  ɵinjectWords as injectWords,
  type ɵMove as Move,
} from '@naswerks/ui-kit/core';
import { ɵDialogState as DialogState } from '@naswerks/ui-kit/dialog';
import { NasLiveRegion } from '@naswerks/ui-kit/floating';
import { NasModalBand, type NasHeadingLevel } from '@naswerks/ui-kit/modal-band';

/** The width of a side panel. The default is `md`. */
export type NasSidePanelWidth = 'sm' | 'md' | 'lg' | 'xl';

/** A width the resize handle's menu offers by name. */
export interface NasSidePanelPreset {
  /** The name in the menu, such as "Narrow". */
  readonly label: string;
  /** The panel's width, in pixels. */
  readonly width: number;
}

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

/** How far a pointer may move between going down and coming up and still be a click, in pixels. */
const CLICK_SLOP_PX = 3;

/** What the screen keeps beside the widest panel, in pixels: the page behind it stays in reach of the pointer. */
const SCREEN_MARGIN_PX = 48;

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
 *
 * With `resizable`, its inner edge is a focusable `separator` naming the panel (`aria-controls`), with the panel's width in
 * `aria-valuenow` (pixels): a drag moves it, the arrows move it by `resizeStep` the way they point, Home and End go to the least
 * and the most width. A click on it, with no drag, or Enter or Space, opens a menu: the host's `presets` by name, then one step
 * narrower and one wider, which stays open so several steps are several clicks. The width a person settles on is the panel's
 * `--nas-side-panel-width` from then on, kept in the browser's storage under `storageKey` and read back, held within the least
 * and the most width; storage that refuses is ignored. Below `md` there is no separator.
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
  /** Lets users resize the panel: by dragging its inner edge, with the arrow keys, or from the menu a click on the edge opens. @default false */
  readonly resizable = input(false, { transform: booleanAttribute });
  /** The smallest width users can resize it to, in pixels. @default 280 */
  readonly minWidth = input<number>(280);
  /** The largest width users can resize it to, in pixels. With `null`, the screen's width less a small margin. @default null */
  readonly maxWidth = input<number | null>(null);
  /** How far an arrow key resizes it, in pixels. @default 40 */
  readonly resizeStep = input<number>(40);
  /** Remembers the resized width in the browser under this key. @default null */
  readonly storageKey = input<string | null>(null);
  /** Widths with a name, such as Narrow and Wide. A click on the panel's inner edge opens a menu of them. @default [] */
  readonly presets = input<readonly NasSidePanelPreset[]>([]);
  /** The test ID. The heading is `{id}-title`, the close button is `{id}-close` and the resize handle is `{id}-resize`. @default null */
  readonly testId = input<string | null>(null);
  /** The panel opened. */
  readonly opened = output<void>();
  /** The panel closed. */
  readonly closed = output<void>();
  /** The user finished resizing. The value is the width in pixels. */
  readonly resized = output<number>();

  private readonly state = new DialogState(this.opened, this.closed);
  /** Whether the panel is open. */
  readonly open = this.state.open;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly words = injectWords('dialog', { close: 'Close' });
  private readonly resizeWords = injectWords('sidePanel', { resize: 'Resize the panel', narrower: 'Narrower', wider: 'Wider' });
  /** The menu a click on the separator opens. */
  private readonly moves = injectMovesMenu();
  protected readonly widthClass = computed(() => WIDTH_CLASS[this.width()]);
  protected readonly resizeName = this.resizeWords.resize;
  protected readonly resizeId = computed(() => testIdOf(this.testId(), 'resize'));

  /** The width a person settled on, in pixels; null until they resize it, and the panel is as wide as `width` or the host's variable says. */
  private readonly settled = signal<number | null>(null);
  /** The panel's width and the screen's as last measured, in pixels; null until the panel is drawn open in a browser. */
  private readonly measured = signal<{ readonly width: number; readonly screen: number } | null>(null);
  /** The least width and the most: the host's, the most never past what the screen has room for, and never under the least. */
  protected readonly least = computed(() => Math.max(0, Math.round(this.minWidth())));
  protected readonly most = computed(() => {
    const screen = this.measured()?.screen ?? null;
    const most = Math.min(this.maxWidth() ?? Infinity, screen === null ? Infinity : screen - SCREEN_MARGIN_PX);
    return Math.max(this.least(), Math.round(most));
  });
  /** The most width as the separator says it: none while no screen was measured and the host gave none. */
  protected readonly mostSaid = computed(() => (Number.isFinite(this.most()) ? this.most() : null));
  /**
   * The settled width within the least and the most, as the box's own `--nas-side-panel-width`; null leaves the box as wide as
   * `width` or the host's variable says. It waits for the screen's width, which the most width is held against.
   */
  protected readonly ownWidth = computed(() => {
    const settled = this.settled();
    return this.resizable() && settled !== null && this.measured() !== null ? `${this.clamp(settled)}px` : null;
  });
  /** The width the separator says: the one drawn. */
  protected readonly now = computed(() => Math.round(this.measured()?.width ?? this.least()));
  private drag: { pointer: number; from: number; at: number } | null = null;
  /** The pointer that is down has moved the edge: the click that ends it opens no menu. */
  private dragged = false;

  constructor() {
    // While the panel can be resized: the kept width is read, and the box and the screen are measured when either changes its size.
    afterRenderEffect((onCleanup) => {
      if (!this.resizable() || !this.view) return;
      const kept = this.read();
      if (kept !== null) this.settled.set(kept);
      const Observer = this.view.ResizeObserver;
      if (!Observer) return;
      const observer = new Observer(() => this.measure());
      observer.observe(this.dialog().nativeElement);
      observer.observe(this.box().nativeElement);
      onCleanup(() => observer.disconnect());
    });
  }

  /** Opens the panel. */
  show(): void {
    this.state.show(this.dialog().nativeElement, this.modal());
    if (this.resizable()) this.measure();
  }

  /** Closes the panel. */
  close(): void {
    this.dialog().nativeElement.close();
  }

  protected onClosed(): void {
    this.moves.close();
    this.state.onClose(this.dialog().nativeElement);
  }

  /** Reads the box's width and the screen's. A panel that is not drawn has neither, and what was measured stays. */
  private measure(): void {
    const width = this.box().nativeElement.getBoundingClientRect().width;
    const screen = this.dialog().nativeElement.clientWidth || (this.view?.innerWidth ?? 0);
    if (width > 0 && screen > 0) this.measured.set({ width, screen });
  }

  /** Measures where nothing has yet: after that, what a person settles on and the browser's own word of a new size keep it. */
  private measureOnce(): void {
    if (this.measured() === null) this.measure();
  }

  private clamp(width: number): number {
    return Math.min(this.most(), Math.max(this.least(), Math.round(Number.isFinite(width) ? width : this.least())));
  }

  /** The kept width, or null: none kept, storage refused, or not a number above zero. */
  private read(): number | null {
    const key = this.storageKey();
    if (!key) return null;
    try {
      const raw = this.view?.localStorage.getItem(key);
      const width = raw === null || raw === undefined ? NaN : Number(raw);
      return Number.isFinite(width) && width > 0 ? width : null;
    } catch {
      return null;
    }
  }

  /** A person settled on a width: it is the panel's, kept under the storage key, and told. */
  private settle(width: number): void {
    const value = this.clamp(width);
    this.settled.set(value);
    this.measured.update((measured) => (measured ? { ...measured, width: value } : measured));
    const key = this.storageKey();
    if (key) {
      try {
        this.view?.localStorage.setItem(key, String(value));
      } catch {
        // A width that could not be kept is no error.
      }
    }
    this.resized.emit(value);
  }

  /** Which way on the screen makes the panel wider: -1 toward the left, 1 toward the right. Its inner edge faces the page. */
  private wider(): 1 | -1 {
    const rtl = this.view?.getComputedStyle(this.host).direction === 'rtl';
    return (this.side() === 'end') === rtl ? 1 : -1;
  }

  /**
   * The arrows move the edge the way they point, by `resizeStep`; Home and End go to the least and the most width; Enter and Space
   * open the menu at the separator.
   */
  protected onResizeKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.showMenu(event.currentTarget as HTMLElement, undefined);
      return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    this.measureOnce();
    let width: number;
    if (event.key === 'ArrowLeft') width = this.now() - this.wider() * this.resizeStep();
    else if (event.key === 'ArrowRight') width = this.now() + this.wider() * this.resizeStep();
    else if (event.key === 'Home') width = this.least();
    else width = this.most();
    event.preventDefault();
    this.settle(width);
  }

  protected onResizeDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    (event.currentTarget as HTMLElement).focus();
    this.measureOnce();
    this.drag = { pointer: event.pointerId, from: event.clientX, at: this.now() };
    this.dragged = false;
  }

  protected onResizeMove(event: PointerEvent): void {
    const drag = this.drag;
    if (!drag || drag.pointer !== event.pointerId) return;
    const moved = event.clientX - drag.from;
    if (!this.dragged && Math.abs(moved) <= CLICK_SLOP_PX) return;
    this.dragged = true;
    const width = this.clamp(drag.at + this.wider() * moved);
    this.settled.set(width);
    this.measured.update((measured) => (measured ? { ...measured, width } : measured));
  }

  protected onResizeUp(event: PointerEvent): void {
    if (!this.drag || this.drag.pointer !== event.pointerId) return;
    this.drag = null;
    if (this.dragged) this.settle(this.now());
  }

  /** The items of the menu, as the panel stands: each preset, ticked when it is the width, then one step each way. */
  private menuItems(): Move[] {
    const presets = this.presets();
    return [
      ...presets.map((preset, index): Move => ({
        id: `preset-${index}`,
        label: preset.label,
        checked: this.clamp(preset.width) === this.now(),
        separator: index === presets.length - 1,
      })),
      { id: 'narrower', label: this.resizeWords.narrower, disabled: this.now() <= this.least() },
      { id: 'wider', label: this.resizeWords.wider, disabled: this.now() >= this.most() },
    ];
  }

  /** A click on the separator, with no drag: the menu of widths, at the pointer, or at the separator for a click with no pointer. */
  protected onResizeClick(event: MouseEvent): void {
    if (this.dragged) {
      this.dragged = false;
      return;
    }
    const at = event.clientX === 0 && event.clientY === 0 ? undefined : { x: event.clientX, y: event.clientY };
    this.showMenu(event.currentTarget as HTMLElement, at);
  }

  /** The menu of widths: the host's presets by name, then one step each way. A step leaves it open; a preset closes it. */
  private showMenu(separator: HTMLElement, at: { readonly x: number; readonly y: number } | undefined): void {
    this.measureOnce();
    const pick = (id: string): void => {
      const preset = /^preset-(\d+)$/.exec(id);
      if (preset) {
        this.moves.close();
        const chosen = this.presets()[Number(preset[1])];
        if (chosen) this.settle(chosen.width);
        separator.focus({ preventScroll: true });
        return;
      }
      this.settle(this.now() + (id === 'wider' ? this.resizeStep() : -this.resizeStep()));
      this.moves.moves(this.menuItems());
    };
    this.moves.show({
      host: separator,
      at,
      moves: this.menuItems(),
      label: this.resizeName,
      part: 'side-panel-moves',
      testId: testIdOf(this.testId(), 'resize-moves'),
      pick,
      closed: (refocus) => {
        if (refocus) separator.focus({ preventScroll: true });
      },
    });
  }
}

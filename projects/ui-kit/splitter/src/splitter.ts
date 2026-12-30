import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import {
  NasAriaIds,
  NasIds,
  NasTestId,
  testIdOf,
  ɵinjectMovesMenu as injectMovesMenu,
  ɵinjectWords as injectWords,
  type ɵMove as Move,
} from '@naswerks/ui-kit/core';

/** The separator's thickness between the two panes, in pixels: each pane gives half of it. */
const SEPARATOR_PX = 8;

/** How far a pointer may move between going down and coming up and still be a click, in pixels. */
const CLICK_SLOP_PX = 3;

/** A size the divider's menu offers by name. */
export interface NasSplitterPreset {
  /** The name in the menu, such as "Narrow". */
  readonly label: string;
  /** The start panel's size, in percent. */
  readonly size: number;
}

/**
 * Two panels with a divider that users can drag.
 *
 * The start pane's share is `size`, in percent of the box (two-way); neither pane goes below its least size
 * (`minStart`, `minEnd`, in pixels). With a `storageKey`, the share a person settles on is kept in the browser's storage and read
 * back, clamped, the next time; storage that refuses is ignored.
 *
 * The separator is a focusable `separator` naming the start pane (`aria-controls`), with its place in `aria-valuenow` (percent):
 * the arrows move it by `step` (toward the line's start and end in the reading direction, or up and down), Home and End to the least
 * sizes. A click on it, with no drag, or Enter or Space, opens a menu: the host's `presets` by name, then one `step` each way, which
 * stays open so several steps are several clicks. Its panes are the host's: `[split-start]` and `[split-end]`, each scrolling inside its own box.
 * With `collapsed`, one pane and the separator are not drawn and the other pane has the whole box; what the hidden pane holds stays
 * in the page.
 */
@Component({
  selector: 'nas-splitter',
  imports: [NasAriaIds, NasTestId],
  templateUrl: './splitter.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'grid min-h-0 min-w-0',
    '[style.grid-template-columns]': 'horizontal() ? tracks() : null',
    '[style.grid-template-rows]': 'horizontal() ? null : tracks()',
  },
})
export class NasSplitter {
  /** `horizontal` puts the panels next to each other, and `vertical` stacks them. @default 'horizontal' */
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal');
  /** The size of the first panel, as a percentage. Two-way. */
  readonly size = model<number>(50);
  /** The smallest size of the first panel, in pixels. @default 120 */
  readonly minStart = input<number>(120);
  /** The smallest size of the second panel, in pixels. @default 120 */
  readonly minEnd = input<number>(120);
  /** How far an arrow key moves the divider, as a percentage. @default 5 */
  readonly step = input<number>(5);
  /** Remembers the size in the browser under this key. @default null */
  readonly storageKey = input<string | null>(null);
  /** Sizes with a name, such as Narrow and Wide. A click on the divider opens a menu of them. @default [] */
  readonly presets = input<readonly NasSplitterPreset[]>([]);
  /** Hides one panel and the divider, so the other panel fills the space. The size is kept for when it shows again. @default null */
  readonly collapsed = input<'start' | 'end' | null>(null);
  /** A name for the divider, for screen readers. @default null */
  readonly label = input<string | null>(null);
  /** The test ID of the divider. The menu a click opens is `{id}-moves-panel`, and an item is `{id}-moves-option-{item}`. @default null */
  readonly testId = input<string | null>(null);
  /** The user finished resizing. */
  readonly resized = output<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly words = injectWords('splitter', {
    label: 'Resize the panes',
    moveLeft: 'Move left',
    moveRight: 'Move right',
    moveUp: 'Move up',
    moveDown: 'Move down',
  });
  /** The menu a click on the separator opens. */
  private readonly moves = injectMovesMenu();
  protected readonly startId = `${inject(NasIds).next('nas-splitter')}-start`;
  protected readonly horizontal = computed(() => this.orientation() === 'horizontal');
  protected readonly name = computed(() => this.label() ?? this.words.label);
  /** The box's length along the split, inside its border; null until it is measured (on a server, and before the first render). */
  private readonly length = signal<number | null>(null);
  /** The least share and the most, in percent, from the least sizes and the box's length. */
  protected readonly floor = computed(() => {
    const length = this.length();
    return length ? Math.min(50, ((this.minStart() + SEPARATOR_PX / 2) / length) * 100) : 0;
  });
  protected readonly ceiling = computed(() => {
    const length = this.length();
    return length ? Math.max(50, 100 - ((this.minEnd() + SEPARATOR_PX / 2) / length) * 100) : 100;
  });
  /** The share drawn: `size`, within the least sizes. */
  protected readonly shown = computed(() => this.clamp(this.size()));
  protected readonly now = computed(() => Math.round(this.shown()));
  protected readonly least = computed(() => Math.round(this.floor()));
  protected readonly most = computed(() => Math.round(this.ceiling()));
  /** The box's tracks: both panes and the separator between them, or one track for the pane that is left. */
  protected readonly tracks = computed(() =>
    this.collapsed() ? 'minmax(0, 1fr)' : `calc(${this.shown()}% - ${SEPARATOR_PX / 2}px) ${SEPARATOR_PX}px minmax(0, 1fr)`,
  );
  private drag: { pointer: number; from: number; at: number } | null = null;
  /** The pointer that is down has moved the divider: the click that ends it opens no menu. */
  private dragged = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (!this.view) return;
      const kept = this.read();
      if (kept !== null) this.size.set(kept);
      // The box inside its border: what the tracks share.
      const measure = (): void => this.length.set((this.horizontal() ? this.host.clientWidth : this.host.clientHeight) || null);
      const Observer = this.view.ResizeObserver;
      const observer = Observer ? new Observer(measure) : null;
      observer?.observe(this.host);
      destroyRef.onDestroy(() => observer?.disconnect());
      measure();
    });
  }

  private clamp(share: number): number {
    const value = Number.isFinite(share) ? share : 50;
    return Math.min(this.ceiling(), Math.max(this.floor(), Math.min(100, Math.max(0, value))));
  }

  /** The kept share, or null: none kept, storage refused, or not a number. Clamped to the box. */
  private read(): number | null {
    const key = this.storageKey();
    if (!key) return null;
    try {
      const raw = this.view?.localStorage.getItem(key);
      const share = raw === null || raw === undefined ? NaN : Number(raw);
      return Number.isFinite(share) ? Math.min(100, Math.max(0, share)) : null;
    } catch {
      return null;
    }
  }

  /** A person settled on a share: it is the size, kept under the storage key, and told. */
  private settle(share: number): void {
    const value = Math.round(this.clamp(share) * 10) / 10;
    this.size.set(value);
    const key = this.storageKey();
    if (key) {
      try {
        this.view?.localStorage.setItem(key, String(value));
      } catch {
        // A share that could not be kept is no error.
      }
    }
    this.resized.emit(value);
  }

  private rtl(): boolean {
    return this.view?.getComputedStyle(this.host).direction === 'rtl';
  }

  /** The arrows by `step` (in the reading direction across, or up and down), Home and End to the least sizes; Enter and Space open the menu. */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.showMenu(event.currentTarget as HTMLElement, undefined);
      return;
    }
    const forward = this.horizontal() ? (this.rtl() ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown';
    const back = this.horizontal() ? (this.rtl() ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp';
    let share: number;
    if (event.key === forward) share = this.shown() + this.step();
    else if (event.key === back) share = this.shown() - this.step();
    else if (event.key === 'Home') share = this.floor();
    else if (event.key === 'End') share = this.ceiling();
    else return;
    event.preventDefault();
    this.settle(share);
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    event.preventDefault();
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    (event.currentTarget as HTMLElement).focus();
    this.drag = { pointer: event.pointerId, from: this.horizontal() ? event.clientX : event.clientY, at: this.shown() };
    this.dragged = false;
  }

  protected onPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    const length = this.length();
    if (!drag || drag.pointer !== event.pointerId || !length) return;
    const moved = (this.horizontal() ? event.clientX : event.clientY) - drag.from;
    if (!this.dragged && Math.abs(moved) <= CLICK_SLOP_PX) return;
    this.dragged = true;
    const toward = this.horizontal() && this.rtl() ? -moved : moved;
    this.size.set(this.clamp(drag.at + (toward / length) * 100));
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!this.drag || this.drag.pointer !== event.pointerId) return;
    this.drag = null;
    if (this.dragged) this.settle(this.shown());
  }

  /** The items of the menu, as the divider stands: each preset, ticked when it is the size, then one step each way. */
  private menuItems(): Move[] {
    const presets = this.presets();
    const back = this.horizontal() ? (this.rtl() ? this.words.moveRight : this.words.moveLeft) : this.words.moveUp;
    const on = this.horizontal() ? (this.rtl() ? this.words.moveLeft : this.words.moveRight) : this.words.moveDown;
    return [
      ...presets.map((preset, index): Move => ({
        id: `preset-${index}`,
        label: preset.label,
        checked: Math.abs(this.clamp(preset.size) - this.shown()) < 0.5,
        separator: index === presets.length - 1,
      })),
      { id: 'back', label: back, disabled: this.shown() <= this.floor() },
      { id: 'on', label: on, disabled: this.shown() >= this.ceiling() },
    ];
  }

  /** A click on the separator, with no drag: the menu of sizes, at the pointer, or at the separator for a click with no pointer. */
  protected onClick(event: MouseEvent): void {
    if (this.dragged) {
      this.dragged = false;
      return;
    }
    const at = event.clientX === 0 && event.clientY === 0 ? undefined : { x: event.clientX, y: event.clientY };
    this.showMenu(event.currentTarget as HTMLElement, at);
  }

  /** The menu of sizes: the host's presets by name, then one step each way. A step leaves it open; a preset closes it. */
  private showMenu(separator: HTMLElement, at: { readonly x: number; readonly y: number } | undefined): void {
    const pick = (id: string): void => {
      const preset = /^preset-(\d+)$/.exec(id);
      if (preset) {
        this.moves.close();
        const chosen = this.presets()[Number(preset[1])];
        if (chosen) this.settle(chosen.size);
        separator.focus({ preventScroll: true });
        return;
      }
      this.settle(this.shown() + (id === 'on' ? this.step() : -this.step()));
      this.moves.moves(this.menuItems());
    };
    this.moves.show({
      host: separator,
      at,
      moves: this.menuItems(),
      label: this.name(),
      part: 'split-moves',
      testId: testIdOf(this.testId(), 'moves'),
      pick,
      closed: (refocus) => {
        if (refocus) separator.focus({ preventScroll: true });
      },
    });
  }
}

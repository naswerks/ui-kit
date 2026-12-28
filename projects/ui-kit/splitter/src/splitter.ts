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
import { NasAriaIds, NasIds, NasTestId, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';

/** The separator's thickness between the two panes, in pixels: each pane gives half of it. */
const SEPARATOR_PX = 8;

/**
 * Two panels with a divider that users can drag.
 *
 * The start pane's share is `size`, in percent of the box (two-way); neither pane goes below its least size
 * (`minStart`, `minEnd`, in pixels). With a `storageKey`, the share a person settles on is kept in the browser's storage and read
 * back, clamped, the next time; storage that refuses is ignored.
 *
 * The separator is a focusable `separator` naming the start pane (`aria-controls`), with its place in `aria-valuenow` (percent):
 * the arrows move it by `step` (toward the line's start and end in the reading direction, or up and down), Home and End to the least
 * sizes. Its panes are the host's: `[split-start]` and `[split-end]`, each scrolling inside its own box.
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
  /** A name for the divider, for screen readers. @default null */
  readonly label = input<string | null>(null);
  /** The test ID of the divider. @default null */
  readonly testId = input<string | null>(null);
  /** The user finished resizing. */
  readonly resized = output<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly words = injectWords('splitter', { label: 'Resize the panes' });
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
  protected readonly tracks = computed(() => `calc(${this.shown()}% - ${SEPARATOR_PX / 2}px) ${SEPARATOR_PX}px minmax(0, 1fr)`);
  private drag: { pointer: number; from: number; at: number } | null = null;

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

  /** The arrows by `step` (in the reading direction across, or up and down), Home and End to the least sizes. */
  protected onKeydown(event: KeyboardEvent): void {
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
  }

  protected onPointerMove(event: PointerEvent): void {
    const drag = this.drag;
    const length = this.length();
    if (!drag || drag.pointer !== event.pointerId || !length) return;
    const moved = (this.horizontal() ? event.clientX : event.clientY) - drag.from;
    const toward = this.horizontal() && this.rtl() ? -moved : moved;
    this.size.set(this.clamp(drag.at + (toward / length) * 100));
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!this.drag || this.drag.pointer !== event.pointerId) return;
    this.drag = null;
    this.settle(this.shown());
  }
}

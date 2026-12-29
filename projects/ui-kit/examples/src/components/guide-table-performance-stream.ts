import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NasTable, localRows, tableSource } from '@naswerks/ui-kit/table/source';
import { NasStickyHeader, NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';

interface Quote {
  readonly id: string;
  readonly name: string;
  readonly price: number;
}

/** Numbers that look random and are the same on every run, each from 0 up to 1. */
function numbersFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** 100,000 rows that change many times a second, each change put in with `setRow`. It shows the changes and the frames this machine drew in the last second. */
@Component({
  selector: 'nas-example-guide-table-performance-stream',
  imports: [NasTable, NasTableScroll, NasStickyHeader, NasTableRow, NasVirtualRows],
  templateUrl: './guide-table-performance-stream.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleGuideTablePerformanceStream {
  private readonly view = inject(DOCUMENT).defaultView;

  protected readonly rates = [
    { perSecond: 1000, label: '1,000 a second' },
    { perSecond: 10_000, label: '10,000 a second' },
    { perSecond: 100_000, label: '100,000 a second' },
  ];
  protected readonly rate = signal(1000);
  protected readonly running = signal(false);
  /** The changes put in and the frames drawn in the last whole second. */
  protected readonly last = signal({ changes: 0, frames: 0 });

  // Made as the example is drawn, never as the page loads.
  private readonly all: readonly Quote[] = Array.from({ length: 100_000 }, (_, i) => ({
    id: `q${i + 1}`,
    name: `Stock ${i + 1}`,
    price: 100,
  }));

  protected readonly quotes = tableSource<Quote>({ key: (row) => row.id, pageSize: this.all.length, load: localRows(this.all) });

  private frame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  protected toggle(): void {
    if (this.running()) this.stop();
    else this.start();
  }

  private start(): void {
    const view = this.view;
    if (!view) return;
    this.running.set(true);
    const next = numbersFrom(11);
    const price = (): number => Math.round(next() * 20_000) / 100;
    let before: number | null = null;
    /** The changes that are due and not put in yet: a part of one is carried to the next frame. */
    let owed = 0;
    let second = { since: 0, changes: 0, frames: 0 };
    const step = (now: number): void => {
      owed += ((now - (before ?? now)) / 1000) * this.rate();
      before = now;
      // No more than a second's changes in one frame, so a tab that slept does not wake to all it missed.
      const count = Math.min(Math.floor(owed), this.rate());
      owed -= count;
      for (let at = 0; at < count; at += 1) {
        const row = this.all[Math.floor(next() * this.all.length) % this.all.length]!;
        this.quotes.setRow({ ...row, price: price() });
      }
      // The first row changes in every frame, so the stream shows on screen.
      this.quotes.setRow({ ...this.all[0]!, price: price() });
      second = { since: second.since || now, changes: second.changes + count, frames: second.frames + 1 };
      if (now - second.since >= 1000) {
        this.last.set({ changes: second.changes, frames: second.frames });
        second = { since: now, changes: 0, frames: 0 };
      }
      this.frame = view.requestAnimationFrame(step);
    };
    this.frame = view.requestAnimationFrame(step);
  }

  private stop(): void {
    this.view?.cancelAnimationFrame(this.frame);
    this.running.set(false);
  }
}

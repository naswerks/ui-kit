import { DestroyRef, inject, signal } from '@angular/core';

/** How long a row stays highlighted, in milliseconds. */
export const NAS_FLASH_MS = 1000;

/** Remembers which rows are open. Rows stay open when the list reloads. */
export class NasRowExpansion {
  private readonly ids = signal<ReadonlySet<string>>(new Set());
  /** The IDs of the open rows. */
  readonly open = this.ids.asReadonly();

  /** Whether a row is open. */
  has(id: string | number): boolean {
    return this.open().has(String(id));
  }

  /** Opens or closes a row. Returns whether it's open now. */
  toggle(id: string | number): boolean {
    const key = String(id);
    let opened = false;
    this.ids.update((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else {
        next.add(key);
        opened = true;
      }
      return next;
    });
    return opened;
  }

  /** Opens a row. */
  show(id: string | number): void {
    this.ids.update((current) => (current.has(String(id)) ? current : new Set([...current, String(id)])));
  }
}

/** Remembers the open tab of each row. */
export class NasRowTabs {
  private readonly tabs = signal<ReadonlyMap<string, string>>(new Map());
  /** The open tab of each row, by row ID. */
  readonly active = this.tabs.asReadonly();

  /** Returns the open tab of a row, or null for the first one. */
  of(id: string | number): string | null {
    return this.active().get(String(id)) ?? null;
  }

  /** Sets the open tab of a row. */
  set(id: string | number, tab: string | null): void {
    if (tab === null) return;
    this.tabs.update((current) => new Map(current).set(String(id), tab));
  }
}

/** Highlights a row for a moment after it changes. Create it in a field of your component. */
export class NasRowFlash {
  private readonly flashing = signal<ReadonlySet<string>>(new Set());
  /** The IDs of the highlighted rows. */
  readonly ids = this.flashing.asReadonly();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.timers.forEach((t) => clearTimeout(t)));
  }

  /** Whether a row is highlighted. */
  has(id: string | number): boolean {
    return this.ids().has(String(id));
  }

  /** Highlights a row. */
  flash(id: string | number): void {
    const key = String(id);
    const running = this.timers.get(key);
    if (running) clearTimeout(running);
    this.flashing.update((current) => new Set([...current, key]));
    this.timers.set(
      key,
      setTimeout(() => {
        this.timers.delete(key);
        this.flashing.update((current) => {
          const next = new Set(current);
          next.delete(key);
          return next;
        });
      }, NAS_FLASH_MS),
    );
  }
}

/** Which row changed last, with a counter. */
export interface NasChangedMark {
  readonly id: string;
  readonly seq: number;
}

/** Returns the next mark for a changed row. */
export function markChanged(previous: NasChangedMark | null, id: string | number): NasChangedMark {
  return { id: String(id), seq: (previous?.seq ?? 0) + 1 };
}

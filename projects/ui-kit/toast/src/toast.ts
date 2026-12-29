import { DOCUMENT } from '@angular/common';
import { Injectable, Injector, afterNextRender, computed, inject, isDevMode, signal } from '@angular/core';
import { NAS_UI_KIT, NasIds, type NasWords, ɵinjectWords as injectWords } from '@naswerks/ui-kit/core';

/** What a toast says besides its own message. */
export const TOAST_WORDS: NasWords['toast'] = { close: 'Close', stillRunning: (message) => `${message} Still running.` };

/** The type of toast: `info`, `success`, `warning`, `error` or `waiting`. */
export type NasToastKind = 'info' | 'success' | 'warning' | 'error' | 'waiting';

/** The options for a toast. */
export interface NasToastOptions {
  /** The text. */
  readonly message: string;
  /** The type of toast. The default is `info`. */
  readonly kind?: NasToastKind;
  /** A button next to the text. */
  readonly action?: { readonly label: string; readonly run: () => void } | null;
  /** A link next to the text. */
  readonly link?: { readonly label: string; readonly href: string } | null;
  /** Makes the text clickable. */
  readonly press?: (() => void) | null;
  /**
   * How long it stays open, in milliseconds, or null to keep it open. An `error` or `waiting` toast always stays open. A toast with
   * an action, a link or clickable text stays open too, unless you give it a time here.
   */
  readonly closeAfterMs?: number | null;
  /** How long a `waiting` toast waits before it says it's still working, in milliseconds. */
  readonly stillRunningAfterMs?: number | null;
  /** The test ID. The close button is `{id}-close` and the action is `{id}-action`. */
  readonly testId?: string | null;
}

/** A toast on screen. */
export interface NasShownToast extends NasToastOptions {
  readonly id: string;
  readonly kind: NasToastKind;
  /** Whether the toast says it's still working. */
  readonly stillRunning: boolean;
}

/** What the host tells the service, and what the service asks of the host. */
export interface NasToastHostPort {
  /** Says words aloud through the live region in reach (the topmost open dialog's, else the host's). */
  announce(words: string, assertive: boolean): void;
}

interface Timing {
  shownAt: number;
  timer: ReturnType<typeof setTimeout> | null;
  stillTimer: ReturnType<typeof setTimeout> | null;
  /** When the toast closes by itself, while no pointer or focus holds it; null when it stays. */
  closesAt: number | null;
  held: boolean;
  /** What was left of its time when a pointer or focus came onto it. */
  left: number | null;
  /** It was a waiting toast: its outcome keeps it on screen at least the kit's least time from when it was shown. */
  waited: boolean;
}

// The toasts: short messages at the foot of the screen that never take focus and never touch one another. `show()` answers the
// toast's id, which `update()`, `replace()` and `close()` take. A note, a success and a warning close by themselves after the
// kit's time (`behavior.toastCloseAfterMs`), waiting while the pointer or focus is on them; an error stays until it is closed, and
// so does a toast that holds something to press (an action, a link, its own text) unless it is given a time of its own.
//
// The waiting kind is work still running: it shows a moving bar, its words change in place through `update()`, and its outcome is
// an `update()` to a success (which then closes by itself, never sooner than `behavior.toastMinimumMs` after it was shown) or to an
// error (which stays). Given `stillRunningAfterMs`, it says it is still running when nothing has come back by then.
//
// Every toast is read aloud, those shown together included. One host draws them, `nas-toast-host`, placed once in the page from
// the application's start: the kit's shell draws it, and an application without the shell places it in its root component. With no
// host on the page after the first render, a toast throws in development.
/** Shows short messages at a corner of the screen. Needs one `<nas-toast-host />` on the page. The app shell already has it. */
@Injectable({ providedIn: 'root' })
export class NasToast {
  private readonly kit = inject(NAS_UI_KIT);
  private readonly words = injectWords('toast', TOAST_WORDS);
  private readonly ids = inject(NasIds);
  private readonly injector = inject(Injector);
  private readonly doc = inject(DOCUMENT);
  private readonly list = signal<readonly NasShownToast[]>([]);
  private readonly timings = new Map<string, Timing>();
  /** The hosts on the page, the newest last: it is the one that speaks. */
  private readonly hosts: NasToastHostPort[] = [];
  private checking = false;

  /** The toasts on screen, oldest first. */
  readonly toasts = computed(() => this.list());

  /** Shows a toast and returns its ID. */
  show(options: NasToastOptions): string {
    const id = this.ids.next('nas-toast');
    const toast: NasShownToast = { ...options, id, kind: options.kind ?? 'info', stillRunning: false };
    this.list.update((list) => [...list, toast]);
    this.timings.set(id, { shownAt: this.now(), timer: null, stillTimer: null, closesAt: null, held: false, left: null, waited: false });
    this.time(toast);
    this.say(toast);
    this.expectHost();
    return id;
  }

  /** Shows an info toast. */
  info(message: string, options?: Omit<NasToastOptions, 'message' | 'kind'>): string {
    return this.show({ ...options, message, kind: 'info' });
  }

  /** Shows a success toast. */
  success(message: string, options?: Omit<NasToastOptions, 'message' | 'kind'>): string {
    return this.show({ ...options, message, kind: 'success' });
  }

  /** Shows a warning toast. */
  warning(message: string, options?: Omit<NasToastOptions, 'message' | 'kind'>): string {
    return this.show({ ...options, message, kind: 'warning' });
  }

  /** Shows an error toast. It stays until it's closed. */
  error(message: string, options?: Omit<NasToastOptions, 'message' | 'kind'>): string {
    return this.show({ ...options, message, kind: 'error' });
  }

  /** Changes a toast that's already open. Returns false if it has closed. */
  update(id: string, change: Partial<NasToastOptions>): boolean {
    const current = this.list().find((t) => t.id === id);
    if (!current) return false;
    const next: NasShownToast = { ...current, ...change, id, kind: change.kind ?? current.kind, stillRunning: false };
    this.list.update((list) => list.map((t) => (t.id === id ? next : t)));
    if (change.kind !== undefined || change.closeAfterMs !== undefined) this.time(next);
    if (change.message !== undefined || change.kind !== undefined) this.say(next);
    return true;
  }

  /** Replaces a toast with a new one. Returns false if it has closed. */
  replace(id: string, options: NasToastOptions): boolean {
    if (!this.list().some((t) => t.id === id)) return false;
    this.clearTimers(id);
    const toast: NasShownToast = { ...options, id, kind: options.kind ?? 'info', stillRunning: false };
    this.list.update((list) => list.map((t) => (t.id === id ? toast : t)));
    // A pointer or focus on the toast it replaces is on this one too.
    const held = this.timings.get(id)?.held ?? false;
    this.timings.set(id, { shownAt: this.now(), timer: null, stillTimer: null, closesAt: null, held, left: null, waited: false });
    this.time(toast);
    this.say(toast);
    return true;
  }

  /** Closes a toast. */
  close(id: string): void {
    this.clearTimers(id);
    this.timings.delete(id);
    this.list.update((list) => list.filter((t) => t.id !== id));
  }

  /**
   * A pointer or focus came onto a toast, or left it: a toast that closes by itself waits while held.
   * @internal The host's to call.
   */
  hold(id: string, held: boolean): void {
    const timing = this.timings.get(id);
    if (!timing || timing.held === held) return;
    timing.held = held;
    if (held) {
      if (timing.closesAt !== null) {
        timing.left = Math.max(0, timing.closesAt - this.now());
        if (timing.timer) clearTimeout(timing.timer);
        timing.timer = null;
      }
    } else if (timing.left !== null) {
      this.closeIn(id, timing, Math.max(timing.left, 1000));
      timing.left = null;
    }
  }

  /**
   * A host comes onto the page; answers the function that takes it off, which leaves every other host in place.
   * @internal The host's to call.
   */
  attach(host: NasToastHostPort): () => void {
    this.hosts.push(host);
    return () => {
      const at = this.hosts.indexOf(host);
      if (at >= 0) this.hosts.splice(at, 1);
    };
  }

  private get host(): NasToastHostPort | null {
    return this.hosts[this.hosts.length - 1] ?? null;
  }

  /** How long a toast of this kind stays, from now; null when it stays until it is closed. */
  private stay(toast: NasShownToast, timing: Timing): number | null {
    if (toast.kind === 'error' || toast.kind === 'waiting') return null;
    if (toast.closeAfterMs === null) return null;
    // Something to press is never taken away by a timer the page did not ask for.
    if (toast.closeAfterMs === undefined && (toast.action || toast.link || toast.press)) return null;
    const after = toast.closeAfterMs ?? this.kit.behavior.toastCloseAfterMs;
    if (!timing.waited) return after;
    return Math.max(after, this.kit.behavior.toastMinimumMs - (this.now() - timing.shownAt));
  }

  private time(toast: NasShownToast): void {
    const timing = this.timings.get(toast.id);
    if (!timing) return;
    if (timing.timer) clearTimeout(timing.timer);
    if (timing.stillTimer) clearTimeout(timing.stillTimer);
    timing.timer = timing.stillTimer = null;
    timing.closesAt = null;
    timing.left = null;
    if (toast.kind === 'waiting') timing.waited = true;
    const stay = this.stay(toast, timing);
    if (stay !== null) {
      if (timing.held) timing.left = stay;
      else this.closeIn(toast.id, timing, stay);
    }
    const still = toast.stillRunningAfterMs;
    if (toast.kind === 'waiting' && typeof still === 'number') {
      timing.stillTimer = setTimeout(() => this.markStill(toast.id), still);
    }
  }

  private closeIn(id: string, timing: Timing, ms: number): void {
    timing.closesAt = this.now() + ms;
    timing.timer = setTimeout(() => this.close(id), ms);
  }

  private markStill(id: string): void {
    const current = this.list().find((t) => t.id === id);
    if (!current || current.kind !== 'waiting') return;
    this.list.update((list) => list.map((t) => (t.id === id ? { ...t, stillRunning: true } : t)));
    this.host?.announce(this.words.stillRunning(current.message), false);
  }

  private clearTimers(id: string): void {
    const timing = this.timings.get(id);
    if (timing?.timer) clearTimeout(timing.timer);
    if (timing?.stillTimer) clearTimeout(timing.stillTimer);
  }

  /** Reads the toast aloud: an error interrupts, anything else waits for a pause. */
  private say(toast: NasShownToast): void {
    const words = toast.kind === 'waiting' && toast.stillRunning ? this.words.stillRunning(toast.message) : toast.message;
    if (this.host) this.host.announce(words, toast.kind === 'error');
    else afterNextRender(() => this.host?.announce(words, toast.kind === 'error'), { injector: this.injector });
  }

  /** After the first render a toast with no host on the page is a mistake: loud in development, quiet otherwise. */
  private expectHost(): void {
    if (this.host || this.checking) return;
    this.checking = true;
    afterNextRender(
      () => {
        this.checking = false;
        if (this.host) return;
        const message =
          "NasToast: no nas-toast-host on the page. The kit's shell draws one; without the shell, place <nas-toast-host /> once in the root component.";
        if (isDevMode()) throw new Error(message);
        this.doc.defaultView?.console.error(message);
      },
      { injector: this.injector },
    );
  }

  private now(): number {
    return Date.now();
  }
}

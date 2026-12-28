import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, InjectionToken, inject, signal, type Signal } from '@angular/core';

// What the browser's storage puts before each key, none by default. Applications on one origin share its storage, so each gives a
// prefix of its own (`{ provide: NAS_STORAGE_PREFIX, useValue: 'atlas:' }`), and the same one to `first-paint.js`. `atlas:` is
// also what NGXS's storage plugin writes under `namespace: 'atlas'`.
/** A prefix for the storage keys, for several apps on the same domain. Give `first-paint.js` the same one as `data-prefix`. */
export const NAS_STORAGE_PREFIX = new InjectionToken<string>('NAS_STORAGE_PREFIX', { providedIn: 'root', factory: () => '' });

// Where the theme's and the shell's state keep a person's choices: a key and a string, as the browser's local storage holds them.
// By default the browser's local storage, each key after `NAS_STORAGE_PREFIX`; nothing on a server, or where the browser refuses
// storage. A host provides its own (`{ provide: NasStorage, useValue: … }`) to keep them elsewhere.
/** Where the theme and sidebar state are saved. The default is local storage. Provide your own class to change it. */
@Injectable({ providedIn: 'root', useFactory: () => new NasLocalStorage(inject(DOCUMENT), inject(NAS_STORAGE_PREFIX)) })
export abstract class NasStorage {
  /** Returns the saved text for a key, or null. */
  abstract read(key: string): string | null;
  /** Saves a text for a key. */
  abstract write(key: string, value: string): void;
  /** Calls `changed` when another tab changes a key. Returns a function that stops it. */
  watch?(key: string, changed: () => void): () => void;
}

/** The browser's local storage, reached through the document, so a server render keeps nothing and throws nothing. */
class NasLocalStorage extends NasStorage {
  constructor(
    private readonly doc: Document,
    private readonly prefix: string,
  ) {
    super();
  }

  private storage(): Storage | null {
    try {
      return this.doc.defaultView?.localStorage ?? null;
    } catch {
      // A browser that refuses storage (a sandboxed frame, a blocked origin) throws on the read of the property itself.
      return null;
    }
  }

  read(key: string): string | null {
    try {
      return this.storage()?.getItem(this.prefix + key) ?? null;
    } catch {
      return null;
    }
  }

  write(key: string, value: string): void {
    try {
      this.storage()?.setItem(this.prefix + key, value);
    } catch {
      // A full or refused storage keeps nothing; the choice still holds for the visit.
    }
  }

  override watch(key: string, changed: () => void): () => void {
    const kept = this.storage();
    const view = this.doc.defaultView;
    if (!kept || !view) return () => undefined;
    // The browser tells every other tab of a write, and names no key when the whole storage is cleared.
    const heard = (event: StorageEvent): void => {
      if (event.storageArea === kept && (event.key === null || event.key === this.prefix + key)) changed();
    };
    view.addEventListener('storage', heard);
    return () => view.removeEventListener('storage', heard);
  }
}

/** Reads a saved value as JSON, or null. */
export function readJson(storage: NasStorage, key: string): unknown {
  const raw = storage.read(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** The media query for the system's dark mode. */
export const NAS_OS_DARK_QUERY = '(prefers-color-scheme: dark)';

/** A signal for the system setting. It's Light on the server. */
export function injectOsScheme(): Signal<'light' | 'dark'> {
  const query = inject(DOCUMENT).defaultView?.matchMedia?.(NAS_OS_DARK_QUERY);
  const os = signal<'light' | 'dark'>(query?.matches ? 'dark' : 'light');
  if (query) {
    const follow = (event: MediaQueryListEvent) => os.set(event.matches ? 'dark' : 'light');
    query.addEventListener('change', follow);
    inject(DestroyRef).onDestroy(() => query.removeEventListener('change', follow));
  }
  return os.asReadonly();
}

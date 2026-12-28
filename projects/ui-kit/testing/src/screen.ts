// A phone or a desktop as `window.matchMedia` answers it, for a jsdom spec (jsdom has no `matchMedia`, so without this every
// `injectMinWidth` reads its server value — a desktop — and `injectCoarsePointer` a mouse). It answers the queries
// the kit's screen signals ask — `(min-width: Nrem)` by the width given, `(pointer: coarse)` by the pointer — and any
// other query `false`; `set` changes the screen and tells every listener, as a browser does on a resize or a rotation.
//
//   const screen = fakeScreen({ width: 390, coarse: true });   // before the TestBed renders
//   afterEach(() => screen.restore());
//   screen.set({ width: 1440, coarse: false });                  // a change the signals follow
//
// Restore it in `afterEach`: a fake left on `window` answers the next spec.
/** Pretends to be a phone or a desktop in a jsdom test. Call `restore()` after each test. */
export interface NasFakeScreen {
  set(next: Partial<NasScreenShape>): void;
  /** How many listeners are still active for a query. */
  listeners(query: string): number;
  restore(): void;
}

export interface NasScreenShape {
  readonly width: number;
  readonly coarse: boolean;
  /** The height of the screen, in pixels. The default is 900. */
  readonly height?: number;
}

/** The window's own `matchMedia` before any fake, carried on each fake so a fake laid over a fake restores the real one. */
const REAL = '__fakeScreenReal';
type Faked = ((query: string) => MediaQueryList) & { [REAL]?: PropertyDescriptor | undefined };

export function fakeScreen(initial: NasScreenShape): NasFakeScreen {
  // A spec that renders twice in one test lays a second fake over the first: the real one is the first fake's, never the first
  // fake itself, or restoring would leave a phone on `window` for every later spec.
  const current = window.matchMedia as Faked | undefined;
  const real = current && REAL in current ? current[REAL] : Object.getOwnPropertyDescriptor(window, 'matchMedia');
  let shape: NasScreenShape = initial;
  const lists = new Set<{ query: string; matches: boolean; listeners: Set<(event: MediaQueryListEvent) => void> }>();
  const answer = (query: string): boolean => {
    const min = /\(min-width:\s*([\d.]+)rem\)/.exec(query);
    if (min) return shape.width >= Number(min[1]) * 16;
    const maxHeight = /\(max-height:\s*([\d.]+)rem\)/.exec(query);
    if (maxHeight) return (!/\(pointer:\s*coarse\)/.test(query) || shape.coarse) && (shape.height ?? 900) <= Number(maxHeight[1]) * 16;
    if (/\(pointer:\s*coarse\)/.test(query)) return shape.coarse;
    if (/\(pointer:\s*fine\)/.test(query)) return !shape.coarse;
    return false;
  };
  const fake: Faked = (query: string) => {
    const entry = { query, matches: answer(query), listeners: new Set<(event: MediaQueryListEvent) => void>() };
    lists.add(entry);
    return {
      media: query,
      get matches() {
        return answer(query);
      },
      addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => entry.listeners.add(listener),
      removeEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) => entry.listeners.delete(listener),
      addListener: () => undefined,
      removeListener: () => undefined,
      onchange: null,
      dispatchEvent: () => false,
    } as unknown as MediaQueryList;
  };
  fake[REAL] = real;
  Object.defineProperty(window, 'matchMedia', { configurable: true, writable: true, value: fake });
  return {
    set(next) {
      shape = { ...shape, ...next };
      for (const entry of lists) {
        const matches = answer(entry.query);
        if (matches === entry.matches) continue;
        entry.matches = matches;
        for (const listener of entry.listeners) listener({ matches, media: entry.query } as MediaQueryListEvent);
      }
    },
    listeners(query) {
      return [...lists].filter((entry) => entry.query === query).reduce((n, entry) => n + entry.listeners.size, 0);
    },
    restore() {
      if (real) Object.defineProperty(window, 'matchMedia', real);
      else delete (window as { matchMedia?: unknown }).matchMedia;
      lists.clear();
    },
  };
}

/** The size of a phone and of a desktop. */
export const NAS_PHONE: NasScreenShape = { width: 390, coarse: true };
export const NAS_DESKTOP: NasScreenShape = { width: 1440, coarse: false };
/** The size of a phone held sideways. */
export const NAS_LANDSCAPE: NasScreenShape = { width: 844, height: 390, coarse: true };

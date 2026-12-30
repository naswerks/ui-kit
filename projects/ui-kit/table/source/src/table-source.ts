import { computed, signal, type Signal, type WritableSignal } from '@angular/core';
import { NasRowExpansion } from '@naswerks/ui-kit/record-grid';
import { placesOf, type Places } from './places';

/** How a long list is shown: `pages`, `append` or `blocks`. */
export type NasTableMode = 'pages' | 'append' | 'blocks';

/** The state of a list. */
export type NasTableStateArm = 'loading' | 'ready' | 'empty' | 'error' | 'denied';

/** The state of the next page. */
export type NasTableTailArm = 'idle' | 'loading' | 'error' | 'end';

/** A column to sort by, with its direction. */
export interface NasTableSortKey {
  readonly key: string;
  readonly dir: 'asc' | 'desc';
}

// What the source asks the host's `load` for: rows from `start`, at most `count` of them (never more than the source's
// `maxCount`), in the sort's order, under the filter as the page set it. `parentKey` asks for a row's children. `signal` aborts
// when the answer is no longer wanted.
/** What your `load` function gets: the start, count, sort, filter and a signal that tells you when the request is cancelled. If `parentKey` is set, return the children of that row. */
export interface NasTableRequest<F = unknown, K = string> {
  readonly start: number;
  readonly count: number;
  readonly sort: readonly NasTableSortKey[];
  readonly filter: F;
  readonly parentKey?: K;
  readonly signal: AbortSignal;
}

/** What your `load` function returns: the rows and the total, or `{ denied: true }`. */
export type NasTableAnswer<Row> =
  { readonly rows: readonly Row[]; readonly total: number | null } | { readonly denied: true; readonly reason?: string };

/** The selected rows: a list of keys, or every row that matches the filter (`matching`) without the ones in `except`. */
export interface NasTableSelection<K> {
  readonly keys: ReadonlySet<K>;
  readonly matching: boolean;
  readonly except: ReadonlySet<K>;
}

/** The rows an action is for. */
export interface NasTableTargets<K> {
  readonly keys: readonly K[];
  readonly matching: boolean;
  readonly except: readonly K[];
}

/** What a list is asked: its sort, its filter and its page size. */
export interface NasTableQuestion<F = unknown> {
  readonly sort: readonly NasTableSortKey[];
  readonly filter: F;
  readonly pageSize: number;
}

/** The options for a table source. */
export interface NasTableOptions<Row, K = string, F = unknown> {
  /** Returns the key of a row. */
  key(row: Row): K;
  /** Loads rows from your server. */
  load(request: NasTableRequest<F, K>): Promise<NasTableAnswer<Row>>;
  /** Loads one row for `refreshRow`. Return null if it no longer exists. */
  loadRow?(key: K, signal: AbortSignal): Promise<Row | null>;
  /** How many rows a page has, up to `maxCount`. The default is 20. */
  readonly pageSize?: number;
  /** The most rows one request asks for. Set it to your server's limit. */
  readonly maxCount?: number;
  // `blocks` holds the list's whole length from its first answer and reads the pages near the screen, as the table's virtual rows
  // say which rows are shown (`setVisibleRange`): a person scrolls anywhere in the list at once.
  /**
   * One page at a time (`pages`, the default), more rows as the user scrolls (`append`), or the whole length of the list at once with
   * the rows loaded as they come on screen (`blocks`).
   */
  readonly mode?: NasTableMode;
  /** The sort to start with. */
  readonly sort?: readonly NasTableSortKey[];
  /** The filter to start with. */
  readonly filter?: F;
  /** Returns why a row can't be selected, or null if it can. */
  locked?(row: Row): string | null;
  /** How many pages around the screen to reload on a refresh in `append` and `blocks` mode. The default is 2. */
  readonly near?: number;
  // A list at rest on rows it lacks reads them a moment later; while it keeps moving on to more of them, once it has stopped for this
  // long. With 0 it reads at once, always.
  /** In `blocks` mode, how long to wait for a fast scroll to stop before loading, in milliseconds. The default is 100. */
  readonly loadDelay?: number;
  /** In `blocks` mode, the most pages of rows to keep. The ones shown longest ago are dropped first. By default, every page is kept. */
  readonly maxBlocks?: number;
  // A row's children are read whole unless this is set: a group of a list grouped on a server may hold more rows than a page should
  // read at once. With it, a row's children are read this many at a time, the first as the row opens and the next on each
  // `loadMoreChildren`, and a refresh reads as many again as were on screen.
  /** How many children of a row to load at a time. By default, a row's children are all loaded when it opens. */
  readonly childPageSize?: number;
  // A new question (a sort, a filter) that fails keeps the rows on screen and the state they had, as a failed page does: the failure
  // is in `error()`, the state rows say it, and `retry()` asks it again. Off unless set: the list empties into its error state.
  /** Keeps the old rows on screen when a new sort or filter fails. */
  readonly keepRowsOnError?: boolean;
}

/** A row in its place in append mode, the place its server gave it. */
interface Slot<Row> {
  readonly row: Row;
  /** When the answer that put it here was asked for. */
  readonly at: number;
  /** Read before the last refresh and not since: shown until it comes near the screen and is read again. */
  readonly stale: boolean;
}

/** A page of a list in blocks mode, at the place its server gave it. */
interface Block<Row> {
  /** Its rows from its first place on; `null` where the row has gone since. */
  readonly rows: readonly (Row | null)[];
  /** When the answer that put it here was asked for. */
  readonly at: number;
  /** Read before the last refresh and not since: shown until it comes near the screen and is read again. */
  readonly stale: boolean;
}

/** The newest word on a row: the row, or `null` once it is gone. */
interface Word<Row> {
  readonly row: Row | null;
  /** When it was asked for, by the source's own count: an answer asked for before that is older. */
  at: number;
  /** Whether the page put it in (`setRow`, `removeRow`), and the save it is the answer of, by when that was started. */
  readonly put: boolean;
  readonly save: number;
}

/** A row's children: their state, their rows, why they were refused, and the version of the list they were last asked for in. */
interface Children<Row> {
  readonly state: NasTableStateArm;
  readonly rows: readonly Row[];
  readonly reason: string | null;
  readonly version: number;
  /** Whether the server holds more of them than were read: `idle` when it does, `end` when it does not, and how the next read stands. */
  readonly tail: NasTableTailArm;
  /** The server's place of the first child not read yet. */
  readonly next: number;
  /** How many children the server says the row has, or null when it does not say. */
  readonly total: number | null;
}

type Purpose = 'query' | 'page' | 'refresh' | 'more' | 'stale' | 'block';

/** What a request reads, and how to send the same one again. */
interface Ask<K> {
  readonly what: 'rows' | 'row' | 'children';
  /** The row read, or the row whose children are; `null` for the list's own rows. */
  readonly key: K | null;
  readonly start: number;
  readonly count: number;
  readonly purpose: Purpose;
  /** Asked while rows were on screen for a refresh, a page or a new question: `refreshing` counts it. */
  readonly counted: boolean;
  /** When what it goes on from was asked for, for the second part of an answer and on; its own time otherwise. */
  readonly sent?: number;
  again(): Promise<void>;
}

/** A request on its way. */
interface Asked<K> extends Ask<K> {
  readonly controller: AbortController;
  readonly version: number;
  /** When it was sent, by the source's own count. */
  readonly sent: number;
  /** How many rows taken out since it was sent stood before the first it asks for: its rows stand that many places sooner. */
  shift: number;
  /** Settles once its answer, or its failure, has been taken in. */
  done: Promise<void>;
}

/** A request that failed, and what it threw. */
interface Failure<K> {
  readonly asked: Asked<K>;
  readonly reason: unknown;
}

const NO_KEYS = new Set<never>();

/** How long a list that has come upon rows it lacks waits to see whether it is moving on, in milliseconds: two frames of a screen. */
const MOVING_ON_MS = 32;

// Makes a table's source: the rows of one list and everything about them a table draws, held as signals, fed by the host's own
// `load`. Created anywhere (a service, a store's service, a component) and kept as long as its holder: a table that is destroyed
// and drawn again finds its rows, its open rows and its scroll where it left them.
/**
 * Creates a table source, which loads the rows and keeps track of paging, sorting, filters and selection. Keep it in a service to
 * remember them.
 */
export function tableSource<Row, K = string, F = unknown>(options: NasTableOptions<Row, K, F>): NasTableSource<Row, K, F> {
  return new NasTableSource(options);
}

// The source behind a table. It never fetches: every read is a request to the host's `load`, a start, a count, the sort, the
// filter and an abort signal. A new sort, filter or refresh starts a new version of the list: the old version's requests are
// aborted and their answers dropped. In pages mode one page is on its way at a time, the last one asked for. In blocks mode the
// pages near the screen are, each in the place its start gives it, and the list is as long as its total from the first answer.
//
// One rule says which of two answers is newer, whatever each is (a page, a refresh, one row, a row's children, a row the page put in, a
// row taken out): the one asked for later. The newest word on each row is kept while something older may still come, so an older answer
// brings what it has that is news and nothing else. What such an answer cannot know (the order, the total, a row that moved up) is read
// once more after it has landed, so nothing on its way is ever given up for a change, and a list that changes all the time still shows.
/** Loads the rows of a table and keeps track of paging, sorting, filters and selection. */
export class NasTableSource<Row, K = string, F = unknown> {
  /** One page at a time (`pages`), or more rows as the user scrolls (`append`). */
  readonly mode: NasTableMode;

  private readonly options: NasTableOptions<Row, K, F>;
  private readonly near: number;

  private readonly sizeHeld = signal(20);
  private readonly pageRows = signal<readonly Row[]>([]);
  /** In append mode, every place read so far, by the server's own numbering; `null` where it answered no row. */
  private readonly slots = signal<readonly (Slot<Row> | null)[]>([]);
  /** In blocks mode, the pages read so far, by the place each starts at. */
  private readonly blocks = signal<ReadonlyMap<number, Block<Row>>>(new Map());
  // A new page size asks the list anew, and the pages on hand stay on screen until its answer lands: they stand where the size they
  // were read by put them, not where the new one would.
  /** In blocks mode, the page size the pages on hand were read by. */
  private laid = 0;
  /** In blocks mode with no total, where the list ends, once a page has come back short. */
  private readonly edge = signal<number | null>(null);
  private readonly startHeld = signal(0);
  private readonly totalHeld = signal<number | null>(null);
  private readonly stateHeld = signal<NasTableStateArm>('loading');
  private readonly tailHeld = signal<NasTableTailArm>('idle');
  private readonly refreshesOut = signal(0);
  private readonly sortHeld = signal<readonly NasTableSortKey[]>([]);
  private readonly filterHeld: WritableSignal<F>;
  private readonly selectionHeld = signal<NasTableSelection<K>>({ keys: NO_KEYS, matching: false, except: NO_KEYS });
  private readonly failures = signal<readonly Failure<K>[]>([]);
  private readonly deniedHeld = signal<string | null>(null);
  private readonly pauses = signal(0);
  private readonly childrenHeld = signal<ReadonlyMap<K, Children<Row>>>(new Map());
  private readonly scrollKept = signal<number | null>(null);

  /** How many rows a page has. */
  readonly pageSize = this.sizeHeld.asReadonly();
  /** The most rows one request asks for. */
  readonly maxCount = computed(() => {
    const most = this.options.maxCount;
    return most === undefined ? this.sizeHeld() : Math.max(1, Math.floor(most));
  });
  /** The rows of the current page, or every loaded row in `append` and `blocks` mode. */
  readonly rows: Signal<readonly Row[]>;
  /** How many places the list has: one for each row in `rows`, or in `blocks` mode one for each row of the whole list. */
  readonly placeCount: Signal<number>;
  // What `rows` gives is a page's to keep, so a row put in afterwards goes into a copy of it. This list is the source's own: a row
  // put in place of another with its key is written into it as long as no page has read `rows` since, so a reader here reads a
  // length, a row or the rows of a window and lets go. It tells its readers of every row put in, where `rows` gives a new list.
  /** The rows as the source holds them, for the kit's own parts: never kept from one change to the next. */
  readonly ɵheld: Signal<readonly Row[]>;
  /** The position of the first row on screen, counted from 0. */
  readonly start = this.startHeld.asReadonly();
  /** The number of rows in the whole list, or null if it's unknown. */
  readonly total = this.totalHeld.asReadonly();
  /** The state of the list: `loading`, `ready`, `empty`, `error` or `denied`. */
  readonly state = this.stateHeld.asReadonly();
  /** The state of the next page in `append` mode. */
  readonly tail = this.tailHeld.asReadonly();
  /** Whether the rows are being loaded again. */
  readonly refreshing = computed(() => this.refreshesOut() > 0);
  /** The current sort. */
  readonly sort = this.sortHeld.asReadonly();
  /** The current filter. */
  readonly filter: Signal<F>;
  /** What the list is asked now: its sort, its filter and its page size. Save it to bring the list back with `setQuestion`. */
  readonly question = computed<NasTableQuestion<F>>(() => ({
    sort: this.sortHeld(),
    filter: this.filterHeld(),
    pageSize: this.sizeHeld(),
  }));
  /** The selected rows. */
  readonly selection = computed<NasTableSelection<K>>(() => {
    const held = this.selectionHeld();
    if (!this.options.locked) return held;
    const onHand = [...this.ɵheld(), ...this.childRows().values()];
    const locked = new Set(onHand.filter((row) => this.lockReason(row) !== null).map((row) => this.keyOf(row)));
    if (locked.size === 0) return held;
    return held.matching
      ? { ...held, except: new Set([...held.except, ...locked]) }
      : { ...held, keys: new Set([...held.keys].filter((key) => !locked.has(key))) };
  });
  /** The current page, starting at 1. */
  readonly page = computed(() => Math.floor(this.startHeld() / this.sizeHeld()) + 1);
  /** The number of pages, or null if it's unknown. */
  readonly pages = computed(() => {
    const total = this.totalHeld();
    return total === null ? null : Math.max(1, Math.ceil(total / this.sizeHeld()));
  });
  /** Whether something couldn't be loaded. */
  readonly failed = computed(() => this.failures().length > 0);
  /** The error of the last failed request. */
  readonly error = computed<unknown>(() => this.failures().at(-1)?.reason ?? null);
  /** Why the user has no access, if your server gave a reason. */
  readonly deniedReason = this.deniedHeld.asReadonly();
  /** Whether refreshes are on hold. */
  readonly paused = computed(() => this.pauses() > 0);
  /** The keys of the open rows. */
  readonly expansion = new NasRowExpansion();
  /** The saved scroll position. */
  readonly keptScroll = this.scrollKept.asReadonly();
  /** How many rows are selected, or null if it's unknown. */
  readonly selectedCount = computed(() => {
    const selection = this.selection();
    if (!selection.matching) return selection.keys.size;
    const total = this.totalHeld();
    const leftOut = [...selection.except].filter((key) => !this.childKeys.has(key)).length;
    return total === null ? null : Math.max(0, total - leftOut);
  });

  /** Each row's place among the rows on screen, by key. */
  private readonly places = computed(() => {
    const rows = this.held();
    if (this.placesKept?.rows === rows) return this.placesKept.places;
    return placesOf(rows, (row) => this.keyOf(row));
  });
  /** The places of the rows a row was put into: the same keys in the same order, so the same places. */
  private placesKept: { readonly rows: readonly Row[]; readonly places: Places<K> } | null = null;
  /** The rows on screen as the source holds them. Read only for what a row put in place of another with its key leaves as it was. */
  private readonly held: Signal<readonly Row[]>;
  // A list of the page's rows that `swap` made and nothing outside has read yet is the source's alone: the next row is put into
  // it, so a burst of changed rows copies the list once and not once for each.
  /** The page's rows as `swap` last made them, until `rows` is read. */
  private own: Row[] | null = null;
  /** The keys of the rows on screen, in their order: the same for as long as rows are only put in place of others with their keys. */
  private readonly heldKeys = computed(() => this.held().map((row) => this.keyOf(row)));
  // Read by the box that picks every row. Without a rule for locks it is the keys alone, so a row put in costs it nothing.
  /** The keys of the rows on screen that can be picked: every one, less the locked ones where the list has a rule for locks. */
  readonly ɵpickable = computed<readonly K[]>(() => {
    const keys = this.heldKeys();
    if (!this.options.locked) return keys;
    const rows = this.ɵheld();
    return keys.filter((_, at) => this.lockReason(rows[at]!) === null);
  });
  /** Counts the times rows were written into `own` where it stood, which makes no new list: `ɵheld` tells its readers by it. */
  private readonly puts = signal(0);
  /** Whether `ɵheld`'s readers were told of a row written into `own` and have not read it since. */
  private told = false;
  /** Blocks mode: each row's place in the whole list, by key. A row two pages hold stands where the page read last has it. */
  private readonly spots = computed(() => {
    const spots = new Map<K, number>();
    const read = new Map<K, number>();
    for (const [start, block] of this.blocks())
      block.rows.forEach((row, i) => {
        if (row === null) return;
        const key = this.keyOf(row);
        if (spots.has(key) && read.get(key)! >= block.at) return;
        spots.set(key, start + i);
        read.set(key, block.at);
      });
    return spots;
  });
  /** Every child row on hand, by key. */
  private readonly childRows = computed(
    () => new Map([...this.childrenHeld().values()].flatMap((held) => held.rows.map((row) => [this.keyOf(row), row] as const))),
  );
  /** The keys that came as a row's children, kept after the rows go: a selection may still name them. */
  private readonly childKeys = new Set<K>();
  private version = 0;
  private readonly out = new Set<Asked<K>>();
  /** Counts the requests sent and the rows put in and taken out, so it is known which came first. */
  private clock = 0;
  /** The newest word on each row that something on its way may still speak of. */
  private readonly words = new Map<K, Word<Row>>();
  /** When the newest answer for the list's own rows was asked for: its total stands. */
  private listAt = 0;
  /** The rows taken out: told once more that one is gone, the list changes nothing. */
  private readonly gone = new Set<K>();
  /** The list is to be read once more, when nothing for it is on its way. */
  private again: { readonly done: Promise<void>; readonly end: () => void } | null = null;
  private started = false;
  private savings = 0;
  /** While a save is out, and for the rest of the turn it settles in, for the page to put in what it answered: answers wait. */
  private quiet: { readonly over: Promise<void>; readonly end: () => void } | null = null;
  /** The save whose answer the page is taking in now, by when it was started. */
  private answering = 0;
  /** When the list was last forgotten: a save started before that is another list's. */
  private resetAt = 0;
  private heldRefresh = false;
  private readonly heldRows = new Set<K>();
  private visible: { start: number; count: number } | null = null;
  private waiters: (() => void)[] = [];
  private readonly loadDelay: number;
  private readonly maxBlocks: number;
  /** Blocks mode: which way the rows shown last scrolled, down the list (1), up it (-1) or neither. */
  private heading = 0;
  /** Blocks mode: when the list last came upon pages it lacks, which those were, and the wait for it to stop moving on to others. */
  private wantedAt = 0;
  private wantedLast = '';
  private waiting: ReturnType<typeof setTimeout> | null = null;
  /** Blocks mode: when each page was last shown, by a count of its own, for `maxBlocks`. */
  private readonly shownAt = new Map<number, number>();
  private looks = 0;

  constructor(options: NasTableOptions<Row, K, F>) {
    this.options = options;
    this.mode = options.mode ?? 'pages';
    this.near = Math.max(0, Math.floor(options.near ?? 2));
    this.loadDelay = Math.max(0, options.loadDelay ?? 100);
    this.maxBlocks = options.maxBlocks === undefined ? Infinity : Math.max(1, Math.floor(options.maxBlocks));
    this.sizeHeld.set(this.sizeOf(options.pageSize ?? 20));
    this.sortHeld.set(options.sort ?? []);
    this.filterHeld = signal(options.filter as F);
    this.filter = this.filterHeld.asReadonly();
    this.held = computed(() => (this.mode === 'pages' ? this.pageRows() : this.mode === 'append' ? this.appended() : this.blockRows()));
    this.rows = computed(() => {
      const rows = this.held();
      if (rows === this.own) this.own = null;
      return rows;
    });
    this.ɵheld = computed(
      () => {
        this.puts();
        this.told = false;
        return this.held();
      },
      // The same list holds another row after a put: every reading is a new one.
      { equal: () => false },
    );
    this.placeCount = computed(() => (this.mode === 'blocks' ? this.extent() : this.held().length));
  }

  // ── Asking ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Connects a table. The first one starts loading the rows. */
  attach(): void {
    if (!this.started) void this.query();
  }

  /** Loads the next page in `append` mode. */
  loadMore(): Promise<void> {
    if (this.mode !== 'append' || this.tailHeld() !== 'idle' || this.stateHeld() !== 'ready') return Promise.resolve();
    if (this.outdated()) return Promise.resolve();
    const start = this.slots().length;
    const total = this.totalHeld();
    if (total !== null && start >= total) {
      this.tailHeld.set('end');
      return Promise.resolve();
    }
    this.tailHeld.set('loading');
    return this.ask(start, this.sizeHeld(), 'more');
  }

  /** Shows a page, starting at 1. */
  setPage(page: number): Promise<void> {
    if (this.mode !== 'pages') return this.query();
    return this.turnTo((Math.max(1, Math.floor(page)) - 1) * this.sizeHeld());
  }

  /** Changes the page size and keeps the first row on screen. */
  setPageSize(size: number): Promise<void> {
    const next = this.sizeOf(size);
    if (next === this.sizeHeld()) return Promise.resolve();
    // A page on its way is where the person is going: its first row is the one to keep.
    const first = this.listAsks().find((asked) => asked.purpose !== 'refresh')?.start ?? this.startHeld();
    this.sizeHeld.set(next);
    if (!this.started) return Promise.resolve();
    // A page of another size starts in other places: the pages on hand say nothing of them.
    if (this.mode === 'blocks') return this.query();
    if (this.mode !== 'pages') return Promise.resolve();
    return this.turnTo(Math.floor(first / next) * next);
  }

  // Sorts by a key: a press on a key that sorts first turns ascending into descending, then off. With `add` the key joins the
  // sort after the others (or turns, or leaves it). `dir` sets the direction outright. A new sort starts a new version.
  /** Sorts by a key: up, down, then off. Use `add` to sort by more than one, and `dir` to choose the direction yourself. */
  setSort(key: string, how: { readonly add?: boolean; readonly dir?: 'asc' | 'desc' | null } = {}): Promise<void> {
    const current = this.sortHeld();
    const at = current.findIndex((s) => s.key === key);
    const turned = (dir: 'asc' | 'desc' | undefined): 'asc' | 'desc' | null =>
      how.dir !== undefined ? how.dir : dir === undefined ? 'asc' : dir === 'asc' ? 'desc' : null;
    let next: NasTableSortKey[];
    if (how.add) {
      const dir = turned(current[at]?.dir);
      next = at < 0 ? [...current, { key, dir: dir ?? 'asc' }] : current.flatMap((s) => (s.key !== key ? [s] : dir ? [{ key, dir }] : []));
    } else {
      const dir = turned(at === 0 ? current[0]!.dir : undefined);
      next = dir ? [{ key, dir }] : [];
    }
    this.sortHeld.set(next);
    return this.query();
  }

  /** Sets the filter and goes to the first page. */
  setFilter(filter: F): Promise<void> {
    this.filterHeld.set(filter);
    if (this.selectionHeld().matching) this.clearSelection();
    return this.query();
  }

  // Sets what the list is asked in one go, for a saved view, an address or a store that holds it: one new version and one request,
  // where `setSort` and `setFilter` in turn make two.
  /** Sets the sort, the filter and the page size together, and loads the list once. Leave one out to keep it as it is. */
  setQuestion(question: Partial<NasTableQuestion<F>>): Promise<void> {
    if (question.pageSize !== undefined) this.sizeHeld.set(this.sizeOf(question.pageSize));
    if (question.sort !== undefined) this.sortHeld.set(question.sort);
    if ('filter' in question) {
      this.filterHeld.set(question.filter as F);
      if (this.selectionHeld().matching) this.clearSelection();
    }
    return this.query();
  }

  // Reads the list again as a new version, the rows on screen staying until the new ones land: the page in pages mode; in append
  // and blocks mode the pages near the screen (every page, when no part says which rows are), the rest marked stale and read again as they come
  // near. While a page, a new question or another refresh is on its way it waits for that to land, then runs once for all the calls that
  // came meanwhile: a list refreshed faster than it loads still changes. While paused it is held, and runs once on the last `resume()`.
  /** Loads the rows again. The old ones stay on screen until the new ones arrive. */
  refresh(): Promise<void> {
    if (this.pauses() > 0) {
      this.heldRefresh = true;
      return this.whenRun();
    }
    const waitsFor = (asked: Asked<K>): boolean => asked.purpose !== 'more' && asked.purpose !== 'stale' && asked.purpose !== 'block';
    if (this.listAsks().some(waitsFor)) return this.readAgain();
    const state = this.stateHeld();
    if ((state !== 'ready' && state !== 'empty') || (this.mode !== 'pages' && this.outdated())) return this.query();
    // The rows alone are asked for anew: an answer on its way for one row, or for a row's children, stands by when it was asked for.
    this.version += 1;
    this.cancel((asked) => asked.what === 'rows');
    const size = this.sizeHeld();
    if (this.mode === 'pages') return this.ask((this.page() - 1) * size, size, 'refresh');
    const near = new Set(this.nearPages());
    if (this.mode === 'blocks')
      this.blocks.update(
        (blocks) =>
          new Map([...blocks].map(([start, block]) => [start, near.has(start) || block.stale ? block : { ...block, stale: true }])),
      );
    else
      this.slots.update((slots) =>
        slots.map((slot, at) => (slot && !near.has(Math.floor(at / size) * size) ? { ...slot, stale: true } : slot)),
      );
    const asks = this.spans(near.size > 0 ? [...near] : [0], 'refresh');
    // The next page was on its way in the version before: it is still wanted.
    if (this.tailHeld() === 'loading') asks.push(this.ask(this.slots().length, size, 'more'));
    return Promise.all(asks).then(() => undefined);
  }

  /** Loads one row again, using `loadRow`. Without `loadRow`, it reloads the list. */
  refreshRow(key: K): Promise<void> {
    if (this.pauses() > 0) {
      this.heldRows.add(key);
      return this.whenRun();
    }
    const loadRow = this.options.loadRow;
    if (!loadRow) return this.refresh();
    this.cancel((asked) => asked.what === 'row' && asked.key === key);
    return this.send<Row | null>(
      { what: 'row', key, start: -1, count: 1, purpose: 'refresh', counted: false, again: () => this.refreshRow(key) },
      (signal) => loadRow.call(this.options, key, signal),
      (row, asked) => {
        this.forgive(asked);
        const newest = this.hear(key, { row, at: asked.sent, put: false, save: 0 });
        if (newest !== null) this.swap(new Map([[key, newest]]));
        else if (row === null) this.takeOut(key, asked.sent, false);
      },
    );
  }

  /** Loads whatever failed again. */
  retry(): Promise<void> {
    if (this.stateHeld() === 'denied') return Promise.resolve();
    const failed = this.failures().map((failure) => failure.asked);
    this.failures.set([]);
    const lists = failed.filter((asked) => asked.what === 'rows');
    const question = lists.find((asked) => asked.purpose === 'query');
    if (question) return this.query(question.start);
    const runs = failed.filter((asked) => asked.what !== 'rows').map((asked) => asked.again());
    if (this.mode === 'pages') {
      // The page a person turned to reads the list too, so it answers for a refresh that failed; one on its way already does.
      const page = lists.find((asked) => asked.purpose === 'page') ?? lists.at(-1);
      if (page && this.listAsks().length === 0) runs.push(page.again());
    } else {
      for (const asked of lists) {
        if (asked.purpose === 'more') {
          this.tailHeld.set('idle');
          runs.push(this.loadMore());
        } else {
          const size = this.sizeHeld();
          const start = asked.start - asked.shift;
          runs.push(
            ...this.spans(
              Array.from({ length: Math.ceil(asked.count / size) }, (_, i) => start + i * size),
              asked.purpose,
            ),
          );
        }
      }
    }
    return Promise.all(runs).then(() => undefined);
  }

  /** Puts refreshes on hold, for example while the user is editing. */
  pause(): void {
    this.pauses.update((n) => n + 1);
    const refresh = (asked: Asked<K>): boolean => asked.what === 'rows' && (asked.purpose === 'refresh' || asked.purpose === 'stale');
    if (this.listAsks().some(refresh)) this.heldRefresh = true;
    this.cancel(refresh);
  }

  /** Ends one `pause()`. A refresh on hold runs when the last one ends. */
  resume(): void {
    if (this.pauses() === 0) return;
    this.pauses.update((n) => n - 1);
    if (this.pauses() > 0) return;
    const waiters = this.waiters;
    this.waiters = [];
    const runs: Promise<void>[] = [];
    if (this.heldRefresh) runs.push(this.refresh());
    else for (const key of this.heldRows) runs.push(this.refreshRow(key));
    this.heldRefresh = false;
    this.heldRows.clear();
    void Promise.all(runs).then(() => waiters.forEach((done) => done()));
  }

  // Runs a save, and answers its work. No answer applies while it is out. One that was asked for before it settled is older than it: it
  // brings nothing back that the page put in for the save, and the list is read once more after it.
  /** Runs a save, and makes sure a slower request can't bring the old value back. */
  saving<T>(work: Promise<T> | (() => Promise<T>)): Promise<T> {
    this.savings += 1;
    const save = (this.clock += 1);
    if (!this.quiet) {
      let end!: () => void;
      this.quiet = { over: new Promise((done) => (end = done)), end: () => end() };
    }
    // Started inside a promise, so work that throws before it starts is a save that failed.
    const running = new Promise<T>((done) => done(typeof work === 'function' ? work() : work));
    return running.finally(() => {
      this.savings -= 1;
      this.answering = save;
      this.clock += 1;
      for (const word of this.words.values()) if (word.put) word.at = this.clock;
      if (this.out.size > 0) void this.readAgain();
      setTimeout(() => {
        this.answering = 0;
        if (this.savings > 0 || !this.quiet) return;
        const { end } = this.quiet;
        this.quiet = null;
        end();
        this.forget();
        this.runAgain();
      });
    });
  }

  /** Loads the children of a row. With `childPageSize`, the first of them, or as many as were loaded before. */
  loadChildren(parentKey: K): Promise<void> {
    this.cancel((asked) => asked.what === 'children' && asked.key === parentKey);
    const held = this.childrenHeld().get(parentKey);
    this.setChildren(parentKey, {
      state: held && held.state !== 'error' ? held.state : 'loading',
      rows: held?.rows ?? [],
      reason: held?.reason ?? null,
      version: this.version,
      // A read of more that was on its way is cancelled with the rest: the row has more to read, as before it.
      tail: held && held.tail !== 'loading' ? held.tail : 'idle',
      next: held?.next ?? 0,
      total: held?.total ?? null,
    });
    const page = this.childPage();
    return this.readChildren(parentKey, [], 0, this.version, undefined, page === null ? Infinity : Math.max(page, held?.rows.length ?? 0));
  }

  /** Loads the next children of a row, where `childPageSize` left some on the server. */
  loadMoreChildren(parentKey: K): Promise<void> {
    const held = this.childrenHeld().get(parentKey);
    const page = this.childPage();
    if (!held || page === null || held.state !== 'ready' || (held.tail !== 'idle' && held.tail !== 'error')) return Promise.resolve();
    this.setChildren(parentKey, { ...held, tail: 'loading' });
    return this.readChildren(parentKey, held.rows, held.next, held.version, undefined, held.rows.length + page);
  }

  /** Returns the children of a row, or null. */
  childrenOf(parentKey: K): readonly Row[] | null {
    const held = this.childrenHeld().get(parentKey);
    return held && (held.state === 'ready' || held.state === 'empty') ? held.rows : null;
  }

  /** Returns the state of a row's children, or null. */
  childrenStateOf(parentKey: K): NasTableStateArm | null {
    return this.childrenHeld().get(parentKey)?.state ?? null;
  }

  // `idle`: the server holds more than were read; `loading` and `error`: how the read of the next ones stands; `end`: all are read.
  /** Returns whether a row has more children to load: `idle` if it has, `loading`, `error`, or `end` once all are loaded. Null for a row with no children loaded. */
  childrenTailOf(parentKey: K): NasTableTailArm | null {
    return this.childrenHeld().get(parentKey)?.tail ?? null;
  }

  /** Returns how many children the server says a row has, or null if it didn't say. */
  childrenTotalOf(parentKey: K): number | null {
    return this.childrenHeld().get(parentKey)?.total ?? null;
  }

  /** Returns why the user can't see a row's children, or null. */
  childrenDeniedReasonOf(parentKey: K): string | null {
    return this.childrenHeld().get(parentKey)?.reason ?? null;
  }

  /** Removes the loaded children of a row. */
  forgetChildren(parentKey: K): void {
    const theirs = (asked: Asked<K>): boolean => asked.what === 'children' && asked.key === parentKey;
    this.cancel(theirs);
    this.keepLocks();
    if (this.failures().some(({ asked }) => theirs(asked))) this.failures.update((held) => held.filter(({ asked }) => !theirs(asked)));
    if (this.childrenHeld().has(parentKey)) this.childrenHeld.update((map) => new Map([...map].filter(([key]) => key !== parentKey)));
  }

  /** Tells the source which rows are on screen. */
  setVisibleRange(start: number, count: number): void {
    const shown = { start: Math.max(0, start), count: Math.max(0, count) };
    // A move of less than a screen is a scroll, and the list reads ahead of it; a longer one is a jump, with nothing ahead to read.
    const by = shown.start - (this.visible?.start ?? shown.start);
    if (by !== 0) this.heading = Math.abs(by) <= Math.max(shown.count, this.visible!.count) ? Math.sign(by) : 0;
    this.visible = shown;
    if (this.mode === 'append' && !this.outdated()) this.spans(this.stalePages(), 'stale');
    if (this.mode === 'blocks') {
      const size = this.sizeHeld();
      for (let at = Math.floor(shown.start / size) * size; at < shown.start + shown.count; at += size)
        this.shownAt.set(at, (this.looks += 1));
      this.readBlocks();
    }
  }

  // Forgets the list: its rows, total, page, page size, sort and filter (back to the ones it opened with), selection, open rows,
  // children and kept scroll, its requests out aborted. The next table or call loads it afresh. For a source an application keeps
  // across a sign-out, whose rows must not outlive the person who read them.
  /** Clears everything. Call it when the user signs out. */
  reset(): void {
    this.newVersion();
    this.started = false;
    this.failures.set([]);
    this.visible = null;
    this.heading = 0;
    this.wantedAt = 0;
    this.heldRefresh = false;
    this.heldRows.clear();
    this.clearRows();
    this.stateHeld.set('loading');
    this.deniedHeld.set(null);
    this.sizeHeld.set(this.sizeOf(this.options.pageSize ?? 20));
    this.sortHeld.set(this.options.sort ?? []);
    this.filterHeld.set(this.options.filter as F);
    this.clearSelection();
    this.childKeys.clear();
    this.words.clear();
    this.gone.clear();
    this.resetAt = this.clock += 1;
    for (const key of [...this.expansion.open()]) this.expansion.toggle(key);
    this.scrollKept.set(null);
  }

  /** Saves the scroll position. */
  keepScroll(top: number | null): void {
    this.scrollKept.set(top);
  }

  // ── A host's own answers ───────────────────────────────────────────────────────────────────────────────────────────────

  /** Updates a row you already have, such as the result of a save. */
  setRow(row: Row): void {
    this.setRows([row]);
  }

  /** Updates several rows you already have, in one pass. */
  setRows(rows: readonly Row[]): void {
    if (this.save() < this.resetAt) return;
    const put = new Map<K, Row>();
    for (const row of rows) {
      const key = this.keyOf(row);
      // A row that is gone is not put back, nor one that a later save has answered.
      const word = this.words.get(key);
      if (word && (word.row === null || word.save > this.save())) continue;
      if (this.out.size > 0 || this.onHand(key)) this.words.set(key, { row, at: (this.clock += 1), put: true, save: this.save() });
      put.set(key, row);
    }
    if (put.size > 0) this.swap(put);
  }

  // Takes a row the server says is gone out of the list, and the total one lower, once however often it is told. When it was the only
  // row on screen the list is empty, or the page that now ends it is asked for. Where a row may have moved up into its place, or the
  // total may have left it out already, the list is read once more, once for all the rows a turn takes out.
  /** Takes a row out of the list after your server has deleted it, and lowers the total. */
  removeRow(key: K): void {
    if (this.gone.has(key) && !this.onHand(key)) return;
    this.cancel((asked) => asked.what === 'row' && asked.key === key);
    this.words.set(key, { row: null, at: (this.clock += 1), put: true, save: this.save() });
    this.takeOut(key, this.clock, true);
  }

  /** Returns the row with this key, if it's in `rows`. */
  rowOf(key: K): Row | undefined {
    const at = this.places().get(key);
    return at === undefined ? undefined : this.ɵheld()[at];
  }

  /** Returns the row at a place in the list, or undefined if it isn't loaded. */
  rowAt(index: number): Row | undefined {
    if (this.mode !== 'blocks') return this.ɵheld()[index];
    const size = this.laid || this.sizeHeld();
    const start = Math.floor(index / size) * size;
    const row = this.blocks().get(start)?.rows[index - start];
    return row === undefined || row === null || this.spots().get(this.keyOf(row)) !== index ? undefined : row;
  }

  /** Returns the position of a row in the whole list, or -1. */
  indexOf(key: K): number {
    if (this.mode === 'blocks') return this.spots().get(key) ?? -1;
    const at = this.places().get(key);
    return at === undefined ? -1 : this.startHeld() + at;
  }

  /** Returns the key of a row. */
  keyFor(row: Row): K {
    return this.keyOf(row);
  }

  // ── The selection ──────────────────────────────────────────────────────────────────────────────────────────────────────

  /** Whether a row is selected. */
  isSelected(key: K): boolean {
    const selection = this.selection();
    return selection.matching ? !selection.except.has(key) : selection.keys.has(key);
  }

  /** Selects or clears a row. Without `on`, it switches. */
  select(key: K, on?: boolean): void {
    if (this.lockOf(key) !== null) return;
    const want = on ?? !this.isSelected(key);
    const selection = this.selectionHeld();
    const toggled = (set: ReadonlySet<K>, add: boolean): ReadonlySet<K> => {
      const next = new Set(set);
      if (add) next.add(key);
      else next.delete(key);
      return next;
    };
    this.selectionHeld.set(
      selection.matching
        ? { ...selection, except: toggled(selection.except, !want) }
        : { ...selection, keys: toggled(selection.keys, want) },
    );
  }

  /** Selects or clears every loaded row, except locked ones. */
  selectLoaded(on: boolean): void {
    const selection = this.selectionHeld();
    if (!on && selection.matching) {
      this.clearSelection();
      return;
    }
    const keys = new Set(selection.keys);
    const except = new Set(selection.except);
    for (const row of this.held()) {
      if (this.lockReason(row) !== null) continue;
      const key = this.keyOf(row);
      except.delete(key);
      if (on && !selection.matching) keys.add(key);
      else keys.delete(key);
    }
    this.selectionHeld.set({ ...selection, keys, except });
  }

  /** Selects every row on the server that matches the filter. Your server must skip locked rows that haven't been loaded. */
  selectMatching(): void {
    this.selectionHeld.set({ keys: NO_KEYS, matching: true, except: NO_KEYS });
  }

  /** Clears the selection. */
  clearSelection(): void {
    this.selectionHeld.set({ keys: NO_KEYS, matching: false, except: NO_KEYS });
  }

  /** Returns why a row can't be selected, or null if it can or isn't loaded. */
  lockOf(key: K): string | null {
    const row = this.rowOf(key) ?? this.childRows().get(key);
    return row === undefined ? null : this.lockReason(row);
  }

  /** Returns the rows an action is for: the selection if this row is in it, or only this row. */
  targetsOf(key: K): NasTableTargets<K> {
    if (!this.isSelected(key)) return { keys: [key], matching: false, except: [] };
    const selection = this.selection();
    return selection.matching
      ? { keys: [], matching: true, except: [...selection.except] }
      : { keys: [...selection.keys], matching: false, except: [] };
  }

  // ── Inside ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

  private keyOf(row: Row): K {
    return this.options.key(row);
  }

  /** The save whose answer the page is taking in; what it puts in at any other time counts as now. */
  private save(): number {
    return this.answering || this.clock;
  }

  /** Takes in a word on a row, unless a newer one is known. Answers the newest: the row as it stands, or `null` when it is gone. */
  private hear(key: K, word: Word<Row>): Row | null {
    const known = this.words.get(key);
    if (known && known.at > word.at) return known.row;
    // Gone already, it went when that was first heard: what was asked for since does not count it.
    if (word.row === null && this.gone.has(key) && !this.onHand(key)) return null;
    this.words.set(key, word);
    if (word.row !== null) this.gone.delete(key);
    return word.row;
  }

  /** An answer's rows as they stand: each as the newest word has it, without the ones that are gone. */
  private hearAll(rows: readonly Row[], { sent }: Asked<K>): readonly Row[] {
    return rows.map((row) => this.hear(this.keyOf(row), { row, at: sent, put: false, save: 0 })).filter((row) => row !== null);
  }

  /** Forgets the words that nothing on its way is older than. */
  private forget(): void {
    if (this.quiet) return;
    const oldest = Math.min(...[...this.out].map((asked) => asked.sent));
    for (const [key, { at }] of this.words) if (at < oldest) this.words.delete(key);
  }

  /** Puts each row in place of the one with its key, wherever the list shows it. */
  private swap(put: ReadonlyMap<K, Row>): void {
    this.keepLocks();
    const now = (row: Row): Row => put.get(this.keyOf(row)) ?? row;
    if (this.mode === 'pages') {
      const places = this.places();
      const shown = this.pageRows();
      let rows = this.own === shown ? this.own : null;
      for (const [key, row] of put) {
        const at = places.get(key);
        if (at === undefined) continue;
        rows ??= [...shown];
        rows[at] = row;
      }
      if (rows !== shown) {
        if (rows) {
          this.placesKept = { rows, places };
          this.own = rows;
          this.pageRows.set(rows);
        }
      } else if (!this.told) {
        // One telling for all the rows put in until a reader has read them.
        this.told = true;
        this.puts.update((count) => count + 1);
      }
    } else if (this.mode === 'append') {
      this.slots.update((slots) => slots.map((slot) => (slot && put.has(this.keyOf(slot.row)) ? { ...slot, row: now(slot.row) } : slot)));
    } else {
      const size = this.laid || this.sizeHeld();
      const spots = this.spots();
      const blocks = new Map(this.blocks());
      for (const key of put.keys()) {
        const start = Math.floor((spots.get(key) ?? -1) / size) * size;
        const block = blocks.get(start);
        if (block) blocks.set(start, { ...block, rows: block.rows.map((row) => (row === null ? null : now(row))) });
      }
      this.blocks.set(blocks);
    }
    if (this.childrenHeld().size === 0) return;
    const swapped = (rows: readonly Row[]): readonly Row[] => (rows.some((row) => put.has(this.keyOf(row))) ? rows.map(now) : rows);
    this.childrenHeld.update((map) => new Map([...map].map(([parent, held]) => [parent, { ...held, rows: swapped(held.rows) }])));
  }

  /** Takes a row out that was gone by `at`. `told` when the page says so, of a row it knows was in the list. */
  private takeOut(key: K, at: number, told: boolean): void {
    if (this.gone.has(key) && !this.onHand(key)) return;
    this.gone.add(key);
    const without = (rows: readonly Row[]): readonly Row[] => rows.filter((row) => this.keyOf(row) !== key);
    const onScreen = this.places().has(key);
    const place = this.slots().findIndex((slot) => slot !== null && this.keyOf(slot.row) === key);
    const slot = this.slots()[place];
    const spot = this.mode === 'blocks' ? this.spots().get(key) : undefined;
    this.pageRows.update(without);
    this.slots.update((slots) => slots.filter((each) => each === null || this.keyOf(each.row) !== key));
    // Its place stays, empty, until the pages near the screen are read again: the rows after it stand a place too far till then.
    if (spot !== undefined)
      this.blocks.update((blocks) => {
        const size = this.laid || this.sizeHeld();
        const start = Math.floor(spot / size) * size;
        const block = blocks.get(start);
        return block
          ? new Map(blocks).set(start, { ...block, rows: block.rows.map((row, i) => (start + i === spot ? null : row)) })
          : blocks;
      });
    this.childrenHeld.update(
      (map) =>
        new Map(
          [...map].map(([parent, held]) => {
            const rows = without(held.rows);
            return [parent, { ...held, rows, state: held.state === 'ready' && rows.length === 0 ? 'empty' : held.state }];
          }),
        ),
    );
    this.forgetChildren(key);
    const rest = (keys: ReadonlySet<K>): ReadonlySet<K> => (keys.has(key) ? new Set([...keys].filter((k) => k !== key)) : keys);
    this.selectionHeld.update((s) => ({ ...s, keys: rest(s.keys), except: rest(s.except) }));
    if (!onScreen && this.childKeys.has(key)) {
      if (this.out.size > 0) void this.readAgain();
      return;
    }
    // A total asked for before the row went counted it.
    const total = this.totalHeld();
    if (total !== null && at > this.listAt && (onScreen || told)) this.totalHeld.set(Math.max(0, total - 1));
    if (place >= 0) for (const asked of this.listAsks()) if (asked.start > place && asked.sent < at) asked.shift += 1;
    if (!this.sure(onScreen, slot?.at) || this.listAsks().length > 0) void this.readAgain();
    if (onScreen && this.held().length === 0) this.refill();
  }

  /** Whether the list is known to be as the server has it, less the row just taken out. */
  private sure(onScreen: boolean, at = 0): boolean {
    // Another row moves up into its page, unless that was the last.
    if (this.mode === 'pages') return onScreen && this.startHeld() + this.pageRows().length === this.totalHeld();
    // Every row after it moves up a place, in pages that may not be on hand.
    if (this.mode === 'blocks') return false;
    // The pages read before a save are; so is a row of the newest answer. A later page may have been asked for with the row gone already.
    return this.answering > 0 || (onScreen && at === this.listAt);
  }

  /** What is on its way, or on hand, may not know of a change: the list is read once more, when nothing for it is on its way. */
  private readAgain(): Promise<void> {
    // The children on hand are of the version before: they are read again as their rows land, by this reading or an earlier one.
    this.version += 1;
    if (!this.again) {
      let end!: () => void;
      this.again = { done: new Promise((done) => (end = done)), end: () => end() };
    }
    setTimeout(() => this.runAgain());
    return this.again.done;
  }

  private runAgain(): void {
    const again = this.again;
    if (!again || this.savings > 0 || this.listAsks().length > 0) return;
    this.again = null;
    const state = this.stateHeld();
    // A list that failed waits for a retry, and one that a person edits for them.
    if (this.pauses() > 0) this.heldRefresh = true;
    else if (state === 'ready' || state === 'empty') return void this.refresh().then(again.end);
    again.end();
  }

  /** Whether the list holds a row: one of its own, or a child. */
  private onHand(key: K): boolean {
    return this.places().has(key) || this.childRows().has(key);
  }

  private lockReason(row: Row): string | null {
    return this.options.locked?.(row) ?? null;
  }

  /** Rows are about to leave, or to change: the locks they have now stay in the selection, so none of them comes back into the pick. */
  private keepLocks(): void {
    // With no rule for locks the selection is what is held already.
    if (this.options.locked) this.selectionHeld.set(this.selection());
  }

  /** A page size a host or a person asks for, as a whole number from 1 to the `maxCount` option. */
  private sizeOf(size: number): number {
    return Math.max(1, Math.floor(Math.min(size, this.options.maxCount ?? Infinity)));
  }

  /** Append mode's rows: one that arrived twice, rows having moved between two pages, once, in its first place. */
  private appended(): readonly Row[] {
    const rows = new Map<K, Row>();
    for (const slot of this.slots()) if (slot && !rows.has(this.keyOf(slot.row))) rows.set(this.keyOf(slot.row), slot.row);
    return [...rows.values()];
  }

  /** The requests for the list's own rows that are on their way. */
  private listAsks(): Asked<K>[] {
    return [...this.out].filter((asked) => asked.what === 'rows');
  }

  /** Whether the rows on screen answer an older question: a new sort or filter is on its way, or it failed and they were kept. */
  private outdated(): boolean {
    const asks = [...this.listAsks(), ...this.failures().map((failure) => failure.asked)];
    return asks.some((asked) => asked.what === 'rows' && asked.purpose === 'query');
  }

  /** Blocks mode's rows: every row on hand, in the list's order, each once. */
  private blockRows(): readonly Row[] {
    const spots = this.spots();
    const rows: Row[] = [];
    for (const [start, block] of [...this.blocks()].sort((a, b) => a[0] - b[0]))
      block.rows.forEach((row, i) => {
        if (row !== null && spots.get(this.keyOf(row)) === start + i) rows.push(row);
      });
    return rows;
  }

  /** Blocks mode: how many places the list has: its total, or while that is unknown the places read and one page more. */
  private extent(): number {
    const end = this.totalHeld() ?? this.edge();
    if (end !== null) return end;
    let read = 0;
    for (const [start, block] of this.blocks()) read = Math.max(read, start + block.rows.length);
    return read === 0 ? 0 : read + this.sizeHeld();
  }

  /** Blocks mode: the places the list reads for: the rows shown, and half a page on in the way they last moved. */
  private reach(): { readonly from: number; readonly to: number } {
    const shown = this.visible ?? { start: 0, count: 0 };
    const ahead = Math.ceil(this.sizeHeld() / 2);
    return {
      from: Math.max(0, shown.start - (this.heading < 0 ? ahead : 0)),
      to: shown.start + shown.count + (this.heading > 0 ? ahead : 0),
    };
  }

  /** Blocks mode: the pages in reach that are not on hand or are stale, less the ones on their way and the ones that failed. */
  private wantedBlocks(): number[] {
    const count = this.extent();
    if (!this.visible || count === 0) return [];
    const size = this.sizeHeld();
    const { from, to } = this.reach();
    const blocks = this.blocks();
    const asks = [...this.listAsks(), ...this.failures().map((failure) => failure.asked)];
    const wanted: number[] = [];
    for (let start = Math.floor(from / size) * size; start < Math.min(to, count); start += size) {
      const held = blocks.get(start);
      if (held && !held.stale) continue;
      if (asks.some((asked) => asked.what === 'rows' && asked.start < start + size && start < asked.start + asked.count)) continue;
      wanted.push(start);
    }
    return wanted;
  }

  // A list that comes upon rows it lacks waits a moment to see whether it is moving on. At rest, or scrolling on over the same pages,
  // it reads them then. One that keeps coming upon other pages (a scrollbar dragged through the list) would ask for every page it
  // passes: it reads once it has stopped coming upon new ones for `loadDelay`.
  /** Blocks mode: reads the pages in reach that are wanted, a moment from now or once the list has stopped moving on to other pages. */
  private readBlocks(): void {
    if (this.stateHeld() !== 'ready' || this.outdated()) return;
    const wanted = this.wantedBlocks().join();
    if (wanted === '') return;
    if (this.loadDelay === 0) return this.askBlocks();
    // Still waiting for the same pages: the wait runs on.
    if (this.waiting !== null && wanted === this.wantedLast) return;
    const now = Date.now();
    const rested = now - this.wantedAt >= this.loadDelay;
    this.wantedAt = now;
    this.wantedLast = wanted;
    if (this.waiting !== null) clearTimeout(this.waiting);
    this.waiting = setTimeout(
      () => {
        this.waiting = null;
        this.askBlocks();
      },
      rested ? Math.min(MOVING_ON_MS, this.loadDelay) : this.loadDelay,
    );
  }

  private askBlocks(): void {
    if (this.stateHeld() !== 'ready' || this.outdated()) return;
    const { from, to } = this.reach();
    // A page asked for on the way, and now out of reach, is given up.
    this.cancel((asked) => asked.what === 'rows' && asked.purpose === 'block' && (asked.start + asked.count <= from || asked.start >= to));
    const blocks = this.blocks();
    const wanted = this.wantedBlocks();
    this.spans(
      wanted.filter((start) => blocks.has(start)),
      'stale',
    );
    this.spans(
      wanted.filter((start) => !blocks.has(start)),
      'block',
    );
  }

  /** The pages near the screen, by their starts: the rows shown and `near` pages on each side, or in append mode every page held. */
  private nearPages(): number[] {
    const size = this.sizeHeld();
    const held = this.mode === 'blocks' ? this.extent() : this.slots().length;
    const shown = this.visible ?? { start: 0, count: this.mode === 'blocks' ? size : held };
    const first = Math.max(0, Math.floor(shown.start / size - this.near));
    const last = Math.ceil(Math.min(held, shown.start + shown.count + this.near * size) / size);
    return Array.from({ length: Math.max(0, last - first) }, (_, i) => (first + i) * size);
  }

  /** The pages near the screen that hold a stale row, less the ones on their way and the ones that failed, which wait for a retry. */
  private stalePages(): number[] {
    const size = this.sizeHeld();
    const slots = this.slots();
    const asks = [...this.listAsks(), ...this.failures().map((failure) => failure.asked)];
    return this.nearPages().filter(
      (start) =>
        slots.slice(start, start + size).some((slot) => slot?.stale) &&
        !asks.some((asked) => asked.what === 'rows' && asked.start < start + size && start < asked.start + asked.count),
    );
  }

  /** Asks for pages by their starts, in order, neighbors joined into requests of at most `maxCount` rows. */
  private spans(pages: readonly number[], purpose: Purpose): Promise<void>[] {
    const size = this.sizeHeld();
    const spans: { start: number; count: number }[] = [];
    for (const start of pages) {
      const last = spans.at(-1);
      if (last && start === last.start + last.count && last.count + size <= this.maxCount()) last.count += size;
      else spans.push({ start, count: size });
    }
    return spans.map(({ start, count }) => this.ask(start, count, purpose));
  }

  /** A new question (the first load, a sort, a filter): a new version, the rows on screen staying meanwhile. */
  private query(start = 0): Promise<void> {
    this.newVersion();
    this.failures.set([]);
    this.tailHeld.set('idle');
    return this.ask(start, this.sizeHeld(), 'query');
  }

  /**
   * Shows the page that starts at `start` in place of whatever the list was reading. When that was a new question, this page answers
   * it, and fails as it would.
   */
  private turnTo(start: number): Promise<void> {
    const question = this.held().length === 0 || this.outdated();
    this.cancel((asked) => asked.what === 'rows');
    return this.ask(start, this.sizeHeld(), question ? 'query' : 'page');
  }

  /** The only row on screen is gone: the list is empty, or rows the server holds elsewhere take its place. */
  private refill(): void {
    const total = this.totalHeld();
    if (total === 0 || (this.mode === 'append' && this.tailHeld() === 'end')) {
      this.startHeld.set(0);
      this.stateHeld.set('empty');
    } else void this.query(total === null ? this.startHeld() : Math.min(this.startHeld(), this.lastPage(total)));
  }

  /** Where the last page of a list of `total` rows starts. */
  private lastPage(total: number): number {
    return Math.max(0, Math.ceil(total / this.sizeHeld()) - 1) * this.sizeHeld();
  }

  private newVersion(): void {
    this.version += 1;
    this.cancel(() => true);
  }

  /** Gives requests up: aborted, their answers dropped. */
  private cancel(which: (asked: Asked<K>) => boolean): void {
    for (const asked of [...this.out]) {
      if (!which(asked)) continue;
      asked.controller.abort();
      this.leave(asked);
    }
  }

  /** Takes a request off the ones out; answers whether it was out. `refreshing` stops counting it. */
  private leave(asked: Asked<K>): boolean {
    if (!this.out.delete(asked)) return false;
    if (asked.counted) this.refreshesOut.update((n) => n - 1);
    return true;
  }

  private ask(start: number, count: number, purpose: Purpose): Promise<void> {
    this.started = true;
    const drawn = this.held().length > 0;
    // The whole of what is shown is asked for now: what waited to be read once more is.
    if (this.again && (purpose === 'query' || purpose === 'page' || purpose === 'refresh')) {
      this.again.end();
      this.again = null;
    }
    if (purpose === 'query' && !drawn && this.stateHeld() !== 'denied') this.stateHeld.set('loading');
    const most = Math.min(count, this.maxCount());
    return this.send<NasTableAnswer<Row>>(
      {
        what: 'rows',
        key: null,
        start,
        count: most,
        purpose,
        counted: (drawn || this.stateHeld() === 'empty') && (purpose === 'query' || purpose === 'page' || purpose === 'refresh'),
        again: () => this.ask(start, count, purpose),
      },
      (signal) => this.options.load({ start, count: most, sort: this.sortHeld(), filter: this.filterHeld(), signal }),
      (answer, asked) => this.apply(asked, answer),
    );
  }

  /** Sends one request, and takes in its answer (`land`) or its failure while it is still wanted. */
  private send<T>(ask: Ask<K>, read: (signal: AbortSignal) => Promise<T>, land: (answer: T, asked: Asked<K>) => Promise<void> | void) {
    const asked: Asked<K> = {
      ...ask,
      controller: new AbortController(),
      version: this.version,
      sent: ask.sent ?? (this.clock += 1),
      shift: 0,
      done: Promise.resolve(),
    };
    this.out.add(asked);
    if (asked.counted) this.refreshesOut.update((n) => n + 1);
    asked.done = this.receive(asked, read, land);
    return asked.done;
  }

  private async receive<T>(
    asked: Asked<K>,
    read: (signal: AbortSignal) => Promise<T>,
    land: (answer: T, asked: Asked<K>) => Promise<void> | void,
  ): Promise<void> {
    let answer: T;
    try {
      answer = await read(asked.controller.signal);
    } catch (reason) {
      if (this.leave(asked)) this.fail(asked, reason);
      this.forget();
      return this.runAgain();
    }
    while (this.quiet) await this.quiet.over;
    if (this.leave(asked)) await land(answer, asked);
    this.forget();
    this.runAgain();
  }

  private apply(asked: Asked<K>, answer: NasTableAnswer<Row>): Promise<void> | void {
    if ('denied' in answer) {
      this.newVersion();
      this.failures.set([]);
      this.clearRows();
      this.deniedHeld.set(answer.reason ?? null);
      this.stateHeld.set('denied');
      return;
    }
    // A row's word is weighed against a request still on its way, whose answer may be older than this one, against a word newer
    // than this request, and against a row that is gone. With none of those, each row is as this answer has it, and every word
    // on hand is older than anything that can still land: the words are let go, and no word is written for each row only to be
    // forgotten once the answer is in. A million rows are then taken in as one list.
    let plain = this.out.size === 0 && this.gone.size === 0;
    if (plain) {
      for (const word of this.words.values()) {
        if (word.at <= asked.sent && word.row !== null) continue;
        plain = false;
        break;
      }
    }
    if (plain) this.words.clear();
    const heard: readonly (Row | null)[] = plain
      ? answer.rows
      : answer.rows.map((row) => this.hear(this.keyOf(row), { row, at: asked.sent, put: false, save: 0 }));
    const rows = plain ? answer.rows.slice() : heard.filter((row) => row !== null);
    // It counted the rows that have gone since it was asked for.
    const since = [...this.words].filter(([key, word]) => word.row === null && word.at > asked.sent && !this.childKeys.has(key)).length;
    const total = answer.total === null ? null : Math.max(0, answer.total - since);
    if (this.mode === 'pages' && rows.length === 0 && asked.start > 0) {
      // Nothing on this page now: the last page there is, or, while the total is unknown, the page before.
      const last = total === null ? Math.max(0, asked.start - this.sizeHeld()) : this.lastPage(total);
      if (last < asked.start && total !== 0) return this.ask(last, this.sizeHeld(), asked.purpose);
    }
    this.keepLocks();
    this.deniedHeld.set(null);
    if (asked.sent > this.listAt) {
      this.listAt = asked.sent;
      this.totalHeld.set(total);
    }
    if (this.mode === 'pages') {
      // Made here from the answer's rows and read by nothing yet: the first row put in is written into it, with no copy.
      this.own = rows as Row[];
      this.pageRows.set(rows);
      this.startHeld.set(rows.length > 0 ? asked.start : 0);
    } else if (this.mode === 'blocks') this.placeBlocks(asked, heard);
    else this.place(asked, rows, answer.rows.length);
    this.stateHeld.set(this.held().length > 0 ? 'ready' : 'empty');
    if (this.failures().length > 0) this.forgive(asked, new Set(rows.map((row) => this.keyOf(row))));
    // The rows shown may stand where this answer brought none.
    if (this.mode === 'blocks') this.readBlocks();
    return this.readChildrenAgain(rows);
  }

  /**
   * Puts an answer's rows in their places in append mode, and says in `tail` whether there is more to ask for. `came` is how many it had,
   * the ones that are gone among them.
   */
  private place(asked: Asked<K>, rows: readonly Row[], came: number): void {
    const { sent } = asked;
    const total = this.totalHeld();
    const start = asked.start - asked.shift;
    const count = asked.count - (came - rows.length);
    // A row stands where an older page had it until that page is read again, its words the newest wherever it stands.
    const newest = new Map(rows.map((row) => [this.keyOf(row), row] as const));
    const slots: (Slot<Row> | null)[] =
      asked.purpose === 'query' ? [] : this.slots().map((slot) => slot && { ...slot, row: newest.get(this.keyOf(slot.row)) ?? slot.row });
    while (slots.length < start) slots.push(null);
    const reachesEnd = start + count >= slots.length;
    for (let i = 0; i < count; i += 1) {
      const at = start + i;
      if (i < rows.length) slots[at] = { row: rows[i]!, at: sent, stale: false };
      else if (at < slots.length) slots[at] = null;
    }
    // Without a total, a page that comes back short is the last one.
    const short = came < asked.count;
    const end = total ?? (short ? start + rows.length : Infinity);
    if (slots.length > end) slots.length = end;
    while (slots.at(-1) === null) slots.pop();
    this.slots.set(slots);
    const tail = this.tailHeld();
    const next = asked.purpose === 'query' || asked.purpose === 'more';
    // A next page on its way, or one that failed, keeps its own state while other pages land.
    if (!next && tail !== 'idle' && tail !== 'end') return;
    const none = next && came === 0;
    const more = total !== null ? slots.length < total && !none : reachesEnd ? !short : tail !== 'end';
    this.tailHeld.set(more ? 'idle' : 'end');
  }

  /**
   * Puts an answer's rows in their places in blocks mode, a page to each `pageSize` of them. `heard` holds each row as the newest word
   * has it, `null` where it is gone.
   */
  private placeBlocks(asked: Asked<K>, heard: readonly (Row | null)[]): void {
    const size = this.sizeHeld();
    const question = asked.purpose === 'query';
    const before = question ? new Map<K, number>() : this.spots();
    const blocks = new Map(question ? [] : this.blocks());
    if (question) {
      this.shownAt.clear();
      this.laid = size;
    }
    for (let from = 0; from < asked.count; from += size) {
      const start = asked.start + from;
      const rows = heard.slice(from, from + size);
      // A later page the answer did not reach is asked for again by itself. The answer's own first page is held as it came, even
      // with no row: asked again, it would come the same.
      if (rows.length > 0 || from === 0) blocks.set(start, { rows, at: asked.sent, stale: false });
      else blocks.delete(start);
      if (!this.shownAt.has(start)) this.shownAt.set(start, (this.looks += 1));
    }
    // A row that another page holds too has moved. The page that was asked for last has its place: the other gives the row up, so no
    // row stands in the list twice, and is read again when it next comes near the screen.
    heard.forEach((row, i) => {
      const was = row === null ? undefined : before.get(this.keyOf(row));
      if (was === undefined || (was >= asked.start && was < asked.start + asked.count)) return;
      const other = Math.floor(was / size) * size;
      const held = blocks.get(other);
      if (!held) return;
      const here = asked.start + i;
      const [start, place] = held.at > asked.sent ? [Math.floor(here / size) * size, here] : [other, was];
      const page = blocks.get(start);
      if (page) blocks.set(start, { ...page, stale: true, rows: page.rows.map((each, j) => (start + j === place ? null : each)) });
    });
    // Without a total, a page that comes back short is the last one, until a page that reaches that end comes back whole.
    const total = this.totalHeld();
    const edge = this.edge();
    const reached = asked.start + heard.length;
    if (total !== null || question) this.edge.set(null);
    if (total === null && heard.length < asked.count) this.edge.set(reached);
    else if (total === null && edge !== null && reached >= edge) this.edge.set(null);
    const end = total ?? this.edge();
    if (end !== null)
      for (const [start, block] of [...blocks]) {
        if (start >= end) blocks.delete(start);
        else if (start + block.rows.length > end) blocks.set(start, { ...block, rows: block.rows.slice(0, end - start) });
      }
    if (blocks.size > this.maxBlocks) {
      // The pages in reach stay; of the others, the ones shown longest ago go first.
      const { from, to } = this.visible ? this.reach() : { from: asked.start, to: asked.start + asked.count };
      const far = [...blocks.keys()]
        .filter((start) => start + size <= from || start >= to)
        .sort((a, b) => (this.shownAt.get(a) ?? 0) - (this.shownAt.get(b) ?? 0));
      for (const start of far) {
        if (blocks.size <= this.maxBlocks) break;
        blocks.delete(start);
        this.shownAt.delete(start);
      }
    }
    this.blocks.set(blocks);
    this.tailHeld.set('end');
  }

  /** How many children are read at a time, or null where a row's children are read whole. */
  private childPage(): number | null {
    const size = this.options.childPageSize;
    return size === undefined || !Number.isFinite(size) ? null : Math.max(1, Math.floor(size));
  }

  /**
   * Reads a row's children on from the ones `read` so far, the server's first `start`, and holds them once the last has come, or
   * once it holds `want` of them: the rest stay on the server until they are asked for.
   */
  private readChildren(
    parentKey: K,
    read: readonly Row[] = [],
    start = 0,
    version = this.version,
    sent?: number,
    want = Infinity,
  ): Promise<void> {
    // No more is asked for than is still wanted, and never more than one request may ask for.
    const count = Math.min(this.maxCount(), Math.max(1, want - read.length));
    const again = (): Promise<void> => this.loadChildren(parentKey);
    return this.send<NasTableAnswer<Row>>(
      { what: 'children', key: parentKey, start, count, purpose: 'refresh', counted: false, sent, again },
      (signal) => this.options.load({ start, count, sort: this.sortHeld(), filter: this.filterHeld(), parentKey, signal }),
      (answer, asked) => {
        this.keepLocks();
        if ('denied' in answer) {
          this.forgive(asked);
          return this.setChildren(parentKey, {
            state: 'denied',
            rows: [],
            reason: answer.reason ?? null,
            version,
            tail: 'end',
            next: 0,
            total: null,
          });
        }
        for (const row of answer.rows) this.childKeys.add(this.keyOf(row));
        // The ones read first may have changed, or gone, while the rest were on their way.
        const rows = read.map((row) => (this.words.has(this.keyOf(row)) ? this.words.get(this.keyOf(row))!.row : row));
        const known = new Set(read.map((row) => this.keyOf(row)));
        const fresh = answer.rows.filter((row) => !known.has(this.keyOf(row)));
        const now = [...rows.filter((row) => row !== null), ...this.hearAll(fresh, asked)];
        const next = start + answer.rows.length;
        // An answer with nothing new ends the reading, whatever the total says: the server has no more to give.
        const more = fresh.length > 0 && (answer.total === null ? answer.rows.length >= count : next < answer.total);
        if (more && now.length < want) return this.readChildren(parentKey, now, next, version, asked.sent, want);
        this.forgive(asked, new Set(now.map((row) => this.keyOf(row))));
        this.setChildren(parentKey, {
          state: now.length > 0 ? 'ready' : 'empty',
          rows: now,
          reason: null,
          version,
          tail: more ? 'idle' : 'end',
          next,
          total: answer.total,
        });
        // Their row landed in a newer version while they were on their way: they are read once more.
        if (version < this.version && this.onHand(parentKey)) return this.loadChildren(parentKey);
        return this.readChildrenAgain(now);
      },
    );
  }

  /** Reads again the children asked for in an older version, of the rows that have just landed: a row that is gone has none to read. */
  private readChildrenAgain(rows: readonly Row[]): Promise<void> {
    const held = this.childrenHeld();
    if (held.size === 0) return Promise.resolve();
    const out = new Set([...this.out].filter((asked) => asked.what === 'children').map((asked) => asked.key));
    const old = rows
      .map((row) => this.keyOf(row))
      .filter((key) => (held.get(key)?.version ?? this.version) < this.version && !out.has(key));
    return Promise.all(old.map((key) => this.loadChildren(key))).then(() => undefined);
  }

  private setChildren(parentKey: K, children: Children<Row>): void {
    this.childrenHeld.update((map) => new Map(map).set(parentKey, children));
  }

  private clearRows(): void {
    this.keepLocks();
    this.pageRows.set([]);
    this.slots.set([]);
    this.blocks.set(new Map());
    this.edge.set(null);
    this.shownAt.clear();
    if (this.waiting !== null) clearTimeout(this.waiting);
    this.waiting = null;
    this.childrenHeld.set(new Map());
    this.startHeld.set(0);
    this.totalHeld.set(null);
    this.tailHeld.set('idle');
  }

  private fail(asked: Asked<K>, reason: unknown): void {
    this.failures.update((held) => [...held.filter((old) => !this.settles(asked, old.asked)), { asked, reason }]);
    if (asked.what === 'children') {
      const held = this.childrenHeld().get(asked.key!);
      // Read again with their row, whenever that is, as well as by a retry.
      if (held)
        this.setChildren(asked.key!, {
          ...held,
          state: held.state === 'loading' ? 'error' : held.state,
          tail: held.tail === 'loading' ? 'error' : held.tail,
          version: -1,
        });
    }
    if (asked.what !== 'rows') return;
    if (asked.purpose === 'more') this.tailHeld.set('error');
    if (asked.purpose === 'query' && !(this.options.keepRowsOnError && this.held().length > 0)) {
      this.keepLocks();
      this.pageRows.set([]);
      this.slots.set([]);
      this.blocks.set(new Map());
      this.stateHeld.set('error');
    }
  }

  /** An answer has landed: the failures it settles are over. `came` are the keys of the rows it brought. */
  private forgive(asked: Asked<K>, came: ReadonlySet<K> = NO_KEYS): void {
    if (this.failures().length === 0) return;
    // A list asked for later has the row, or counts without it; and the children of a row that is not there are not to be read.
    const without = (key: K): boolean => asked.what === 'rows' && !this.onHand(key);
    const over = (old: Asked<K>): boolean =>
      this.settles(asked, old) ||
      (old.what === 'row' && old.sent < asked.sent && (came.has(old.key!) || without(old.key!))) ||
      (old.what === 'children' && without(old.key!));
    this.failures.update((held) => held.filter((failure) => !over(failure.asked)));
  }

  /** Whether a request that has landed, or failed in its turn, settles an older failure: the same thing asked again, or a list moved on. */
  private settles(asked: Asked<K>, old: Asked<K>): boolean {
    if (asked.what !== 'rows' || old.what !== 'rows') return old.what === asked.what && old.key === asked.key;
    if (asked.purpose === 'query' || asked.purpose === 'page') return true;
    if (asked.purpose === 'more') return old.purpose === 'more';
    // A list read again leaves the page a person turned to, and the next page, still to be read.
    return old.version < asked.version && old.purpose !== 'page' && old.purpose !== 'more';
  }

  private whenRun(): Promise<void> {
    return new Promise((done) => this.waiters.push(done));
  }
}

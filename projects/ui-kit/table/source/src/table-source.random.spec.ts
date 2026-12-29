import { tableSource, type NasTableAnswer, type NasTableMode } from './table-source';

/** A row of the model: `version` goes up with each change the server takes, so an older value is always known from a newer one. */
interface Item {
  readonly id: string;
  readonly version: number;
}

/** Numbers that look random and are the same on every run. */
function numbersFrom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Something on its way: `arrive` is the server's part of a save, and `answer` what comes back. A read is taken as it is sent, and saves
 * reach the server in the order they were sent, though a read may overtake them. The answers come in any order.
 */
interface OnItsWay {
  arrive?: () => void;
  answer(fails: boolean): void;
}

/**
 * One run: a server's list, a source over it, and thirty to sixty steps of what this person, somebody else and the network do, in an order the
 * seed chooses. Somebody else's change is told to the source later, by one of the ways a page has. Answers what went wrong.
 */
async function run(seed: number, mode: NasTableMode): Promise<string | null> {
  const next = numbersFrom(seed);
  const below = (n: number): number => Math.floor(next() * n);
  const any = <T>(all: readonly T[]): T => all[below(all.length)]!;
  const turn = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);

  // The server, which may not know how long its list is.
  const counts = next() < 0.75;
  let list: Item[] = Array.from({ length: 4 + below(9) }, (_, i) => ({ id: `r${i}`, version: 1 }));
  let under: Item[] = Array.from({ length: 3 }, (_, i) => ({ id: `c${i}`, version: 1 }));
  let made = list.length;
  const find = (id: string): Item | undefined => [...list, ...under].find((row) => row.id === id);
  const change = (id: string): Item | null => {
    const bump = (row: Item): Item => (row.id === id ? { ...row, version: row.version + 1 } : row);
    [list, under] = [list.map(bump), under.map(bump)];
    return find(id) ?? null;
  };
  const remove = (id: string): void => {
    [list, under] = [list.filter((row) => row.id !== id), under.filter((row) => row.id !== id)];
  };

  // The network.
  const way: OnItsWay[] = [];
  const read = <T>(value: T): Promise<T> =>
    new Promise((done, failed) => way.push({ answer: (fails) => (fails ? failed(new Error('lost on the way')) : done(value)) }));
  const save = <T>(work: () => T): Promise<T> =>
    new Promise((done, failed) => {
      let value: T;
      const sent: OnItsWay = {
        arrive: () => {
          value = work();
          delete sent.arrive;
        },
        answer: () => (sent.arrive ? failed(new Error('never arrived')) : done(value)),
      };
      way.push(sent);
    });

  const source = tableSource<Item>({
    key: (row) => row.id,
    mode,
    pageSize: 3,
    loadDelay: 0,
    load: ({ start, count, parentKey }): Promise<NasTableAnswer<Item>> => {
      const rows = parentKey === undefined ? list : parentKey === 'r0' ? under : [];
      return read({ rows: rows.slice(start, start + count), total: counts ? rows.length : null });
    },
    loadRow: (id) => read(find(id) ?? null),
  });

  // What a person sees, held against the newest they have seen.
  const seen = new Map<string, number>();
  const taken = new Set<string>();
  /** The rows that show what a save that failed would have made of them, until they are read again. */
  const hoped = new Set<string>();
  const wrong = (): string | null => {
    for (const { id, version } of [...source.rows(), ...(source.childrenOf('r0') ?? [])]) {
      if (taken.has(id)) return `${id} came back after it was removed`;
      if (Number.isInteger(version)) hoped.delete(id);
      else if (hoped.has(id)) continue;
      if (version < (seen.get(id) ?? 0)) return `${id} went back from version ${seen.get(id)} to ${version}`;
      seen.set(id, version);
    }
    return null;
  };

  const told: (() => void)[] = [];
  const shown = (): string[] => [...source.rows(), ...(source.childrenOf('r0') ?? [])].map((row) => row.id);
  const steps: readonly (() => void)[] = [
    () => void source.refresh(),
    () => {
      if (mode === 'pages') void source.setPage(1 + below(4));
      else if (mode === 'append') void source.loadMore();
      // In blocks mode a person scrolls to anywhere in the list, and a little past its end.
      else source.setVisibleRange(below(list.length + 3), 1 + below(6));
    },
    () => void source.loadChildren('r0'),
    () => {
      if (shown().length === 0) return;
      const id = any(shown());
      void source
        .saving(() => save(() => change(id)))
        .then(
          (row) => row && source.setRow(row),
          () => undefined,
        );
    },
    () => {
      // The page shows what it saves at once, and reads the row again when the save fails.
      const all = [...source.rows(), ...(source.childrenOf('r0') ?? [])];
      if (all.length === 0) return;
      const row = any(all);
      source.setRow({ ...row, version: Math.floor(row.version) + 0.5 });
      void source
        .saving(() => save(() => change(row.id)))
        .then(
          (saved) => saved && source.setRow(saved),
          () => {
            hoped.add(row.id);
            seen.set(row.id, Math.floor(seen.get(row.id) ?? 0));
            void source.refreshRow(row.id);
          },
        );
    },
    () => void source.setPageSize(2 + below(3)),
    () => {
      // The list is another one now: it owes nothing to what the page only hoped for in the last.
      for (const [id, version] of seen) seen.set(id, Math.floor(version));
      hoped.clear();
      source.reset();
      source.attach();
    },
    () => {
      if (shown().length === 0) return;
      const id = any(shown());
      if (id === 'r0') return;
      void source
        .saving(() => save(() => remove(id)))
        .then(
          () => {
            taken.add(id);
            source.removeRow(id);
          },
          () => undefined,
        );
    },
    () => {
      const id = any([...list, ...under]).id;
      change(id);
      told.push(() => void source.refreshRow(id));
    },
    () => {
      const id = any([...list, ...under]).id;
      if (id === 'r0') return;
      remove(id);
      told.push(any([() => void source.refreshRow(id), () => source.removeRow(id), () => void source.refresh()]));
    },
    () => {
      made += 1;
      list.splice(below(list.length + 1), 0, { id: `r${made}`, version: 1 });
      told.push(() => void source.refresh());
    },
    () => {
      source.pause();
      told.push(() => source.resume());
    },
  ];

  source.attach();
  for (let i = 30 + below(30); i > 0; i -= 1) {
    const kind = next();
    if (kind < 0.45 && way.length > 0) {
      const saved = way.find((sent) => sent.arrive);
      if (saved && next() < 0.4) saved.arrive!();
      else way.splice(below(way.length), 1)[0]!.answer(next() < 0.15);
    } else if (kind < 0.6 && told.length > 0) told.splice(below(told.length), 1)[0]!();
    else any(steps)();
    await turn();
    const found = wrong();
    if (found) return found;
  }

  // Everything settles: all that is told, all that is on its way, a retry of what failed, and the pages still to come. In blocks mode
  // the whole list is then shown from its top to its end, a page at a time, until a pass over it finds nothing left to read.
  let shownTo = 0;
  let answered = false;
  for (let i = 0; i < 2000; i += 1) {
    if (told.length > 0) told.shift()!();
    else if (way.length > 0) {
      way[0]!.arrive?.();
      way.shift()!.answer(false);
      answered = true;
    } else if (source.failed()) void source.retry();
    else if (mode === 'append' && source.tail() === 'idle' && source.state() === 'ready') void source.loadMore();
    else if (mode === 'blocks' && shownTo < source.placeCount()) {
      source.setVisibleRange(shownTo, source.pageSize());
      shownTo += source.pageSize();
    } else if (mode === 'blocks' && answered) {
      shownTo = 0;
      answered = false;
    } else break;
    await turn();
    const found = wrong();
    if (found) return found;
  }
  if (way.length > 0 || told.length > 0) return 'it never settled';
  const words = (rows: readonly Item[]): string => rows.map((row) => `${row.id}:${row.version}`).join(' ');
  const wanted = mode === 'pages' ? list.slice(source.start(), source.start() + source.pageSize()) : list;
  if (words(source.rows()) !== words(wanted)) return `the rows are ${words(source.rows())}, the server's ${words(wanted)}`;
  if (source.total() !== (counts ? list.length : null)) return `the total is ${source.total()}, the server's ${list.length}`;
  if (source.state() !== (list.length > 0 ? 'ready' : 'empty')) return `the state is ${source.state()} with ${list.length} rows`;
  if (mode === 'append' && list.length > 0 && source.tail() !== 'end') return `the tail is ${source.tail()} at the end of the list`;
  if (source.refreshing()) return 'it still says it is refreshing';
  const children = source.childrenOf('r0');
  if (children && source.rowOf('r0') && words(children) !== words(under)) return `the children are ${words(children)}, not ${words(under)}`;
  return null;
}

describe('the table source, whatever order things happen in', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  for (const mode of ['pages', 'append', 'blocks'] as const)
    it(`${mode}: no old value covers a newer one, no removed row comes back, and it settles on what the server holds`, async () => {
      const wrong: string[] = [];
      for (let seed = 1; seed <= 400 && wrong.length < 5; seed += 1) {
        const found = await run(seed, mode);
        if (found) wrong.push(`seed ${seed}: ${found}`);
      }
      expect(wrong).toEqual([]);
    }, 20_000);
});

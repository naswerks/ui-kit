import { TestBed } from '@angular/core/testing';
import { leaveFakeClock } from '../../test-support/leave-fake-clock';
import { NasFloating } from './floating';

/** A tick for the dialog watcher's records, and one more for what they move. */
const settle = () => new Promise<void>((done) => setTimeout(done, 0));

/**
 * WHAT MUST STAY USABLE OVER AN OPEN MODAL DIALOG MOVES INTO IT. jsdom draws no top layer, so these specs hold the bookkeeping:
 * which dialog is on top, where the followed element goes and comes back to, focus kept across a move, and where words are said.
 * That the moved element can then be pressed, hovered, focused and read is the floating check's, in three real browsers.
 */
describe('NasFloating', () => {
  const proto = HTMLDialogElement.prototype;
  const own = { showModal: proto.showModal, show: proto.show, close: proto.close, matches: proto.matches };
  const modal = new WeakSet<Element>();

  beforeEach(() => {
    // jsdom has no `:modal`: a dialog opened by showModal() answers it here, as a browser's does.
    proto.showModal = function (this: HTMLDialogElement) {
      modal.add(this);
      this.setAttribute('open', '');
    };
    proto.show = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      modal.delete(this);
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
    proto.matches = function (this: HTMLDialogElement, selector: string): boolean {
      return selector === ':modal' ? modal.has(this) && this.hasAttribute('open') : own.matches.call(this, selector);
    } as typeof proto.matches;
  });

  afterEach(() => {
    Object.assign(proto, own);
    document.body.replaceChildren();
  });

  const page = () => {
    document.body.innerHTML = `
      <main><section id="home"><div id="toasts"><button id="action">Undo</button></div><p id="after">after</p></section></main>
      <dialog id="first"></dialog><dialog id="second"></dialog>`;
    const get = (id: string) => document.getElementById(id) as HTMLElement;
    return { toasts: get('toasts'), first: get('first') as HTMLDialogElement, second: get('second') as HTMLDialogElement, get };
  };

  it('moves a followed element into the modal dialog that opens, and back to its own place when it closes', async () => {
    const { toasts, first, get } = page();
    TestBed.inject(NasFloating).follow(toasts);
    expect(toasts.parentElement?.id).toBe('home');
    first.showModal();
    await settle();
    expect(toasts.parentElement).toBe(first);
    first.close();
    await settle();
    expect(toasts.parentElement?.id).toBe('home');
    expect(toasts.nextElementSibling).toBe(get('after'));
  });

  it('follows the topmost dialog: into the second as it opens over the first, back to the first as it closes', async () => {
    const { toasts, first, second } = page();
    const floating = TestBed.inject(NasFloating);
    floating.follow(toasts);
    first.showModal();
    await settle();
    second.showModal();
    await settle();
    expect(floating.topDialog()).toBe(second);
    expect(toasts.parentElement).toBe(second);
    second.close();
    await settle();
    expect(toasts.parentElement).toBe(first);
  });

  it('a dialog opened by show() is not modal: nothing outside it is inert, so nothing moves', async () => {
    const { toasts, first } = page();
    TestBed.inject(NasFloating).follow(toasts);
    first.show();
    await settle();
    expect(toasts.parentElement?.id).toBe('home');
  });

  it('keeps focus inside the followed element across a move by insertion (a browser with no moveBefore)', async () => {
    const { toasts, first, get } = page();
    TestBed.inject(NasFloating).follow(toasts);
    get('action').focus();
    first.showModal();
    await settle();
    expect(toasts.parentElement).toBe(first);
    expect(document.activeElement).toBe(get('action'));
  });

  it('moves with moveBefore where the browser has it, and inserts only where it does not', async () => {
    const { toasts, first } = page();
    const moved: Node[] = [];
    const parents = [first, toasts.parentElement!] as (Node & { moveBefore?: (node: Node, next: Node | null) => void })[];
    for (const parent of parents)
      parent.moveBefore = function (this: Node, node: Node, next: Node | null) {
        moved.push(node);
        this.insertBefore(node, next);
      };
    TestBed.inject(NasFloating).follow(toasts);
    first.showModal();
    await settle();
    first.close();
    await settle();
    expect(moved).toEqual([toasts, toasts]);
    expect(toasts.parentElement?.id).toBe('home');
  });

  it('puts the element back when the dialog it sits in leaves the page while open', async () => {
    const { toasts, first } = page();
    TestBed.inject(NasFloating).follow(toasts);
    first.showModal();
    await settle();
    first.remove();
    await settle();
    expect(toasts.parentElement?.id).toBe('home');
  });

  it('stops following: the element goes back to its place and stays there', async () => {
    const { toasts, first, second } = page();
    const stop = TestBed.inject(NasFloating).follow(toasts);
    first.showModal();
    await settle();
    stop();
    expect(toasts.parentElement?.id).toBe('home');
    second.showModal();
    await settle();
    expect(toasts.parentElement?.id).toBe('home');
  });

  it("says words through the topmost dialog's live region, adding one to a host's dialog that has none, else through the fallback", async () => {
    vi.useFakeTimers();
    try {
      const { first } = page();
      const fallback = document.createElement('div');
      fallback.innerHTML = '<div data-part="live-polite"></div><div data-part="live-assertive"></div>';
      document.body.append(fallback);
      const floating = TestBed.inject(NasFloating);
      floating.follow(document.createElement('div'));

      floating.announce('Saved', false, fallback);
      vi.advanceTimersByTime(200);
      expect(fallback.querySelector('[data-part="live-polite"]')?.textContent).toBe('Saved');

      first.showModal();
      await vi.advanceTimersByTimeAsync(0);
      floating.announce('Could not save', true, fallback);
      vi.advanceTimersByTime(200);
      const region = first.querySelector('[data-part="live-region"]');
      expect(region?.querySelector('[data-part="live-assertive"]')?.textContent).toBe('Could not save');
      expect(region?.querySelector('[role="alert"]')?.getAttribute('aria-live')).toBe('assertive');
      expect(fallback.querySelector('[data-part="live-assertive"]')?.textContent).toBe('');
    } finally {
      await leaveFakeClock();
    }
  });

  /** The lines a live region holds. */
  const lines = (region: Element | null | undefined) => [...(region?.children ?? [])].map((line) => line.textContent);

  it('words that come together are said together, each on its own line; later ones wait until those before have been heard', async () => {
    vi.useFakeTimers();
    try {
      page();
      const fallback = document.createElement('div');
      fallback.innerHTML = '<div data-part="live-polite"></div><div data-part="live-assertive"></div>';
      document.body.append(fallback);
      const polite = fallback.querySelector('[data-part="live-polite"]');
      const floating = TestBed.inject(NasFloating);

      floating.announce('Saved', false, fallback);
      vi.advanceTimersByTime(50);
      floating.announce('Shared', false, fallback);
      vi.advanceTimersByTime(50);
      expect(lines(polite)).toEqual(['Saved', 'Shared']);

      vi.advanceTimersByTime(10);
      floating.announce('Sent', false, fallback);
      floating.announce('Printed', false, fallback);
      vi.advanceTimersByTime(200);
      expect(lines(polite), 'the first two still have their turn').toEqual(['Saved', 'Shared']);
      vi.advanceTimersByTime(500);
      expect(lines(polite)).toEqual(['Sent', 'Printed']);
    } finally {
      await leaveFakeClock();
    }
  });

  it('an error does not wait for polite words', async () => {
    vi.useFakeTimers();
    try {
      page();
      const fallback = document.createElement('div');
      fallback.innerHTML = '<div data-part="live-polite"></div><div data-part="live-assertive"></div>';
      document.body.append(fallback);
      const floating = TestBed.inject(NasFloating);
      floating.announce('Saved', false, fallback);
      vi.advanceTimersByTime(150);
      floating.announce('Could not send', true, fallback);
      vi.advanceTimersByTime(100);
      expect(lines(fallback.querySelector('[data-part="live-assertive"]'))).toEqual(['Could not send']);
    } finally {
      await leaveFakeClock();
    }
  });

  it('words said as the dialog on top closes are said on the page, where they are heard', async () => {
    vi.useFakeTimers();
    try {
      const { first } = page();
      const fallback = document.createElement('div');
      fallback.innerHTML = '<div data-part="live-polite"></div><div data-part="live-assertive"></div>';
      document.body.append(fallback);
      const floating = TestBed.inject(NasFloating);
      floating.follow(document.createElement('div'));
      first.showModal();
      await vi.advanceTimersByTimeAsync(0);
      floating.announce('Saved', false, fallback);
      first.close();
      vi.advanceTimersByTime(100);
      expect(lines(fallback.querySelector('[data-part="live-polite"]'))).toEqual(['Saved']);
    } finally {
      await leaveFakeClock();
    }
  });

  it("uses a dialog's own live region when it has one", async () => {
    const { first } = page();
    first.innerHTML = '<div data-part="live-region"><div data-part="live-polite"></div><div data-part="live-assertive"></div></div>';
    const floating = TestBed.inject(NasFloating);
    floating.follow(document.createElement('div'));
    first.showModal();
    await settle();
    floating.announce('Copied', false, null);
    await new Promise((done) => setTimeout(done, 150));
    expect(first.querySelectorAll('[data-part="live-region"]')).toHaveLength(1);
    expect(first.querySelector('[data-part="live-polite"]')?.textContent).toBe('Copied');
  });
});

import { EnvironmentInjector, createEnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { injectLayer, type Layer, type LayerEnd } from './layers';

/**
 * WHAT IS OPEN OVER THE PAGE, in the order it opened: one Escape goes to one layer and one press outside reaches one, the newest. The
 * layers here are bare elements; the parts drawn on them are proved where they live.
 */
describe('the open layers', () => {
  /** The listeners on the page now: each is taken off by its signal. */
  let listeners: AbortSignal[] = [];
  const listening = () => listeners.filter((signal) => !signal.aborted).length;

  beforeEach(() => {
    listeners = [];
    for (const at of [document, document.documentElement, document.body, window]) {
      const add = at.addEventListener.bind(at) as Document['addEventListener'];
      vi.spyOn(at as Document, 'addEventListener').mockImplementation((type: string, listener: unknown, options?: unknown) => {
        const { signal } = (options ?? {}) as { signal?: AbortSignal };
        if (signal) listeners.push(signal);
        add(type, listener as EventListener, options as AddEventListenerOptions);
      });
    }
    document.body.innerHTML = `
      <main><p id="words">Words</p><button id="trigger">Open</button><button id="other">Another</button>
        <details id="fold" open><summary id="name">More</summary><button id="folded">Open</button></details></main>`;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  const at = (id: string) => document.getElementById(id)!;

  /** A part that draws one layer: it is destroyed with its injector. */
  function part(id: string, layer: Partial<Layer> = {}) {
    const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    const slot = runInInjectionContext(injector, () => injectLayer());
    const ends: LayerEnd[] = [];
    const panel = document.createElement('div');
    panel.id = id;
    panel.innerHTML = `<button id="${id}-act">Act</button>`;
    const open = () => {
      document.body.append(panel);
      slot.opened({ kind: 'over', panel, opener: at('trigger'), ...layer, close: (why) => (ends.push(why), close()) });
    };
    const close = () => {
      panel.remove();
      slot.closed();
    };
    open();
    return { panel, ends, open, close, destroy: () => injector.destroy() };
  }

  const escape = (target: EventTarget = document.body, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, composed: true, ...init });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const send = (target: EventTarget, type: string, init: MouseEventInit = {}) => {
    const event = new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, detail: 1, ...init });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const press = (target: EventTarget) => {
    send(target, 'pointerdown');
    return send(target, 'click');
  };
  const later = () => new Promise((done) => setTimeout(done));

  it('listens to the page only while something is open, however it goes: closed, destroyed, or removed with what it stands in', async () => {
    expect(listening()).toBe(0);
    const first = part('first');
    const second = part('second');
    expect(listening()).toBeGreaterThan(0);
    second.close();
    expect(listening()).toBeGreaterThan(0);
    first.close();
    expect(listening(), 'closed').toBe(0);
    first.open();
    first.destroy();
    expect(listening(), 'destroyed').toBe(0);
    const inFold = part('in-fold', { opener: at('folded') });
    at('fold').remove();
    escape();
    expect([inFold.ends, listening()], 'removed').toEqual([['gone'], 0]);
  });

  it('a layer that is no longer drawn, in a tab or a popover of the page’s own that was hidden, takes no key from the next one', () => {
    const first = part('first');
    const second = part('second');
    Object.defineProperty(second.panel, 'checkVisibility', { value: () => false });
    expect([escape(), first.ends, second.ends]).toEqual([true, ['escape'], ['gone']]);
  });

  it('a press that closed the last layer by moving focus still has its click judged, and then the page is let go', async () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<dialog open><form class="modal-backdrop"><button type="button" id="scrim"></button></form></dialog>',
    );
    const list = part('list');
    send(at('scrim'), 'pointerdown');
    list.close();
    expect(send(at('scrim'), 'click'), "the list took it: the page's own dialog stays").toBe(true);
    await later();
    expect(listening()).toBe(0);
    expect(press(at('scrim')), 'the next one is its own').toBe(false);
  });

  it('the wait for one click never ends the next press: two layers closed by moving focus inside a second each take their own', () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    document.body.insertAdjacentHTML(
      'beforeend',
      '<dialog open><form class="modal-backdrop"><button type="button" id="scrim"></button></form></dialog>',
    );
    const list = part('list');
    send(at('scrim'), 'pointerdown');
    list.close();
    expect(send(at('scrim'), 'click')).toBe(true);
    vi.advanceTimersByTime(950);
    const next = part('next');
    send(at('scrim'), 'pointerdown');
    next.close();
    vi.advanceTimersByTime(100);
    expect(send(at('scrim'), 'click'), "the second list took it: the page's own dialog stays").toBe(true);
    vi.advanceTimersByTime(0);
    expect(listening()).toBe(0);
  });

  it('a press that brings no click is waited for once, and then the page is let go', () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    const list = part('list');
    send(at('words'), 'pointerdown');
    list.close();
    vi.advanceTimersByTime(500);
    send(at('words'), 'pointerdown');
    vi.advanceTimersByTime(500);
    expect(listening(), 'the newer press has its own second').toBeGreaterThan(0);
    vi.advanceTimersByTime(1000);
    expect(listening()).toBe(0);
  });

  it('a modal dialog under another takes no request to close, until it is on top again', () => {
    const dialog = () => document.body.appendChild(document.createElement('dialog'));
    const [lower, upper] = [dialog(), dialog()];
    const first = part('first', { kind: 'modal', panel: lower });
    const second = part('second', { kind: 'modal', panel: upper });
    part('panel');
    const refusing = () => [lower, upper].map((each) => each.getAttribute('closedby'));
    expect(refusing()).toEqual(['none', null]);
    second.close();
    expect(refusing()).toEqual([null, null]);
    second.open();
    first.close();
    expect(refusing()).toEqual([null, null]);
  });

  it('a layer in a <details> that shuts goes with it; one its summary opened stays', async () => {
    const inside = part('inside', { opener: at('folded') });
    const beside = part('beside', { opener: at('name') });
    (at('fold') as HTMLDetailsElement).open = false;
    await later();
    expect([inside.ends, beside.ends]).toEqual([['gone'], []]);
    expect([escape(), beside.ends]).toEqual([true, ['escape']]);
  });

  it('Escape closes the newest first, wherever it is pressed; a layer opened again is the newest', () => {
    const first = part('first');
    const second = part('second');
    escape(at('first-act'));
    expect([first.ends, second.ends]).toEqual([[], ['escape']]);
    second.open();
    first.close();
    first.open();
    escape(at('other'));
    expect([first.ends, second.ends]).toEqual([['escape'], ['escape']]);
    escape();
    expect(second.ends).toEqual(['escape', 'escape']);
    expect(escape(), 'nothing is open').toBe(false);
  });

  it('beside the page: Escape is its own only while focus is in it, and a press on the page goes past it', () => {
    const under = part('under');
    const panel = part('panel', { kind: 'beside', opener: null });
    escape(at('other'));
    expect([under.ends, panel.ends]).toEqual([['escape'], []]);
    expect(escape(at('other')), 'the page has it').toBe(false);
    under.open();
    panel.close();
    panel.open();
    press(at('panel-act'));
    expect([under.ends, panel.ends], 'a press in it').toEqual([['escape'], []]);
    press(at('words'));
    expect([under.ends, panel.ends], 'a press on the page').toEqual([['escape', 'press'], []]);
    escape(at('panel-act'));
    expect(panel.ends).toEqual(['escape']);
  });

  it('modal: the browser closes it, and nothing under it or on the page hears the key; refused, or held down, the key does nothing', () => {
    const under = part('under');
    let busy = false;
    const dialog = part('dialog', { kind: 'modal', opener: null, refuses: () => busy });
    const heard = vi.fn();
    const stop = new AbortController();
    document.addEventListener('keydown', heard, { signal: stop.signal });
    for (const from of [at('dialog-act'), document.body]) {
      expect(escape(from)).toBe(false);
      expect(escape(from, { repeat: true })).toBe(true);
    }
    busy = true;
    expect(escape(at('dialog-act'))).toBe(true);
    press(at('words'));
    stop.abort();
    expect([under.ends, dialog.ends, heard.mock.calls.length]).toEqual([[], [], 0]);
  });

  it('a key with another held, a key of a composition, and one something has used are not its own', () => {
    const { ends } = part('panel');
    for (const init of [
      { shiftKey: true },
      { ctrlKey: true },
      { altKey: true },
      { metaKey: true },
      { isComposing: true },
      { keyCode: 229 },
    ])
      expect(escape(document.body, init)).toBe(false);
    at('other').addEventListener('keydown', (event) => event.preventDefault(), { once: true });
    escape(at('other'));
    expect(ends).toEqual([]);
    escape(at('other'));
    expect(ends).toEqual(['escape']);
  });

  it('a press outside reaches the newest alone; one in it or on what opened it reaches none', () => {
    const first = part('first', { opener: at('other') });
    const second = part('second');
    for (const target of [at('second-act'), at('trigger')]) press(target);
    expect([first.ends, second.ends]).toEqual([[], []]);
    press(at('words'));
    expect([first.ends, second.ends]).toEqual([[], ['press']]);
    press(at('words'));
    expect(first.ends).toEqual(['press']);
  });

  it('a press is judged as it begins: a layer that closed since has still taken it, and one that opened since is not closed', () => {
    const under = part('under');
    const list = part('list');
    send(at('words'), 'pointerdown');
    list.close();
    send(at('words'), 'click');
    expect([under.ends, list.ends]).toEqual([[], []]);
    send(at('words'), 'pointerdown', { button: 2 });
    send(at('words'), 'contextmenu', { button: 2, detail: 0 });
    expect(under.ends).toEqual(['press']);
    const menu = part('menu', { opener: null, place: at('words') });
    send(at('words'), 'auxclick', { button: 2 });
    expect(menu.ends, 'the release of the press that opened it').toEqual([]);
  });

  it('a menu that opens on a press before anything else is open is not closed by its release', () => {
    send(at('words'), 'pointerdown', { button: 2 });
    const menu = part('menu', { opener: null, place: at('words') });
    send(at('words'), 'auxclick', { button: 2 });
    send(at('words'), 'click');
    expect(menu.ends).toEqual([]);
  });

  it('a press that began in a layer and ended outside, or brought no click, closes nothing; the click a key makes in it neither', async () => {
    const { ends } = part('panel');
    send(at('panel-act'), 'pointerdown');
    send(document.body, 'click');
    // A scrollbar: the press brings no click, and the next one is a key's.
    send(at('words'), 'pointerdown');
    send(at('panel-act'), 'click', { detail: 0 });
    await later();
    expect(ends).toEqual([]);
    send(at('words'), 'click', { detail: 0 });
    expect(ends, 'the click a key makes on something else').toEqual(['press']);
  });

  it('a press on a dialog’s backdrop that closes something over the dialog is used, so the dialog stays', () => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<dialog open id="dialog"><button id="opens">Open</button><form class="modal-backdrop"><button type="button" id="scrim"></button></form></dialog>',
    );
    for (const target of ['scrim', 'dialog']) {
      const { ends } = part('panel', { opener: at('opens') });
      expect([press(at(target)), ends]).toEqual([true, ['press']]);
      expect(press(at(target)), 'nothing is over it').toBe(false);
    }
  });

  /** An overlay of the page's own, as the CDK draws one. */
  const overlay = (id: string) => {
    const container = document.querySelector('.cdk-overlay-container') ?? document.body.appendChild(document.createElement('div'));
    container.className = 'cdk-overlay-container';
    container.insertAdjacentHTML('beforeend', `<div><p id="${id}">Words</p></div>`);
  };

  it('an overlay of the page’s own that opened over a layer has the Escape first, which the CDK hears at the body; one under it is not told', () => {
    const told = vi.fn((event: Event) => event.preventDefault());
    const stop = new AbortController();
    for (const kind of ['over', 'modal'] as const) {
      overlay('before');
      const { ends, close } = part('panel', { kind });
      overlay('after');
      document.body.addEventListener('keydown', told, { signal: stop.signal });
      expect(escape(at('panel-act'))).toBe(true);
      expect([told.mock.calls.length, ends], `${kind}: over it`).toEqual([1, []]);
      at('after').parentElement!.remove();
      escape(at('panel-act'));
      expect([told.mock.calls.length, ends], `${kind}: under it`).toEqual([1, kind === 'over' ? ['escape'] : []]);
      close();
      told.mockClear();
      at('before').parentElement!.remove();
    }
    stop.abort();
  });

  it('something of the page’s own that opened over a layer takes the presses on it; what was open before it does not', () => {
    overlay('before');
    const { ends } = part('panel');
    overlay('after');
    press(at('after'));
    expect(ends).toEqual([]);
    press(at('before'));
    expect(ends).toEqual(['press']);
  });

  it('a panel of another library, marked as an overlay, is the page’s own: it has the presses on it and the Escape first', () => {
    const mark = (id: string) =>
      document.body.insertAdjacentHTML('beforeend', `<div data-nas-overlay id="${id}-box"><p id="${id}">Words</p></div>`);
    mark('before');
    const { ends } = part('panel');
    mark('after');
    press(at('after'));
    expect(ends, 'a press on what opened over it').toEqual([]);
    const told = vi.fn((event: Event) => event.preventDefault());
    const stop = new AbortController();
    document.body.addEventListener('keydown', told, { signal: stop.signal });
    escape(at('panel-act'));
    expect([told.mock.calls.length, ends], 'the key goes on to it').toEqual([1, []]);
    stop.abort();
    at('after-box').hidden = true;
    escape(at('panel-act'));
    expect(ends, 'hidden, it has none').toEqual(['escape']);
  });

  it('a press on a marked overlay that was open before the layer closes the layer, as one on the page does', () => {
    document.body.insertAdjacentHTML('beforeend', '<div data-nas-overlay><p id="before">Words</p></div>');
    const { ends } = part('panel');
    press(at('before'));
    expect(ends).toEqual(['press']);
  });

  it('a press on a toast or a tooltip closes nothing, wherever they were first', () => {
    document.body.insertAdjacentHTML('beforeend', '<nas-toast-host><p id="toast">Saved</p></nas-toast-host>');
    const { ends } = part('panel');
    document.body.insertAdjacentHTML('beforeend', '<div role="tooltip" id="tooltip">Words</div>');
    press(at('toast'));
    press(at('tooltip'));
    expect(ends).toEqual([]);
  });

  it('focus that a press leaves nowhere goes back to what opened the layer, never into a text box', () => {
    part('panel');
    press(at('words'));
    expect(document.activeElement).toBe(at('trigger'));
    document.body.insertAdjacentHTML('beforeend', '<dialog open tabindex="-1" id="dialog"></dialog>');
    part('panel');
    at('dialog').focus();
    press(at('dialog'));
    expect(document.activeElement, 'the dialog around has it').toBe(at('trigger'));
    part('panel');
    at('other').focus();
    press(at('other'));
    expect(document.activeElement, 'the press gave it').toBe(at('other'));
    at('other').blur();
    at('words').innerHTML = '<input id="box" />';
    part('panel', { opener: at('box') });
    press(document.body);
    expect(document.activeElement).toBe(document.body);
  });

  it('is judged through a shadow root', () => {
    const root = at('words').attachShadow({ mode: 'open' });
    root.innerHTML = '<button id="shadowed">Open</button><section><b>Words</b></section><i>Other</i>';
    const panel = root.querySelector('section')!;
    const { ends } = part('panel', { opener: root.querySelector('button'), panel });
    press(root.querySelector('b')!);
    press(root.querySelector('button')!);
    expect(ends).toEqual([]);
    press(root.querySelector('i')!);
    expect(ends).toEqual(['press']);
  });
});

import { openDialog } from './open-dialog';

/**
 * SAFARI PICKS WHAT TAKES FOCUS FROM THE STYLE A DIALOG HAD WHILE CLOSED: a closed `modal` is hidden, so it finds nothing and leaves
 * focus on the page. `openDialog` then makes the choice every other browser makes. The stand-in below opens a dialog and, as Safari
 * does, moves no focus; `browserPicks` names what a browser that did choose would have focused.
 */
describe('openDialog', () => {
  const proto = HTMLDialogElement.prototype;
  const own = proto.showModal;
  let browserPicks: string | null = null;

  beforeEach(() => {
    browserPicks = null;
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
      if (browserPicks) this.querySelector<HTMLElement>(browserPicks)?.focus();
    };
  });
  afterEach(() => {
    proto.showModal = own;
    document.body.replaceChildren();
  });

  /** Opens a dialog holding `markup` from a focused button, and answers the id of what holds focus. */
  function open(markup: string, attributes = '', modal = true): string {
    document.body.innerHTML = `<button id="opener"></button><dialog id="dialog" ${attributes}>${markup}</dialog>`;
    document.getElementById('opener')!.focus();
    openDialog(document.querySelector('dialog')!, modal);
    return document.activeElement?.id ?? '';
  }

  it('focuses the first thing Tab would reach, in the order of the page', () => {
    expect(open('<p>Words</p><button id="close"></button><input id="name" />')).toBe('close');
    expect(open('<a>No address</a><a id="terms" href="#terms"></a><button id="close"></button>')).toBe('terms');
    expect(
      open('<h2 id="heading" tabindex="-1"></h2><button id="off" disabled></button><input type="hidden" /><select id="plan"></select>'),
    ).toBe('plan');
    expect(open('<div id="list" tabindex="0"></div><button id="close"></button>')).toBe('list');
  });

  it('an autofocus wins over what stands before it, even one that Tab passes by', () => {
    expect(open('<button id="close"></button><input id="name" autofocus />')).toBe('name');
    expect(open('<button id="close"></button><h2 id="heading" tabindex="-1" autofocus></h2>')).toBe('heading');
    expect(open('<input id="off" autofocus disabled /><button id="close"></button>'), 'one that takes no focus is passed').toBe('close');
  });

  it('with nothing to focus, or an autofocus of its own, the dialog itself holds focus', () => {
    expect(open('<p>Words</p>', 'tabindex="-1"')).toBe('dialog');
    expect(open('<button id="close"></button>', 'tabindex="-1" autofocus')).toBe('dialog');
  });

  it('what the browser chose stays', () => {
    browserPicks = '#name';
    expect(open('<button id="close"></button><input id="name" />')).toBe('name');
  });

  it('a dialog beside the page takes focus as a modal one does', () => {
    const show = proto.show;
    proto.show = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    try {
      expect(open('<button id="close"></button>', '', false)).toBe('close');
    } finally {
      proto.show = show;
    }
  });

  it('works inside a shadow root', () => {
    const root = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
    root.innerHTML = '<dialog><button id="close"></button></dialog>';
    openDialog(root.querySelector('dialog')!);
    expect(root.activeElement?.id).toBe('close');
  });
});

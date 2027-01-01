import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasDialog } from './dialog';
import { NasSidePanel, type NasSidePanelWidth } from '@naswerks/ui-kit/side-panel';

@Component({
  imports: [NasDialog, NasSidePanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-dialog
      heading="Rename the source"
      context="docs-main"
      testId="rename"
      [busy]="busy()"
      [closable]="closable()"
      [closeOnOutsideClick]="closeOnOutsideClick()"
      (opened)="events.push('opened')"
      (closed)="events.push('closed')"
    >
      <button dialog-header-actions type="button" class="btn btn-ghost btn-sm" data-testid="rename-history">History</button>
      <p>Pick a new name.</p>
      <button dialog-actions type="button" class="btn btn-primary">Rename</button>
    </nas-dialog>
    <nas-side-panel heading="Filters" testId="filters" [modal]="modal()" side="start" [width]="width()"
      ><button panel-icon type="button" class="btn btn-ghost btn-sm" data-testid="filters-back" (click)="events.push('back')">Back</button>
      <button panel-header-actions type="button" class="btn btn-ghost btn-sm" data-testid="filters-reset">Reset</button>
      <p>Kinds</p>
      <nas-dialog #inner heading="Save the filters" testId="inner"><button type="button" data-testid="inside">Save</button></nas-dialog>
    </nas-side-panel>
  `,
})
class Host {
  readonly dialog = viewChild.required(NasDialog);
  readonly panel = viewChild.required(NasSidePanel);
  readonly inner = viewChild.required<NasDialog>('inner');
  readonly busy = signal(false);
  readonly closable = signal(true);
  readonly closeOnOutsideClick = signal(true);
  readonly modal = signal(true);
  readonly width = signal<NasSidePanelWidth>('md');
  readonly events: string[] = [];
}

/**
 * THE DIALOG: the browser's own modal `<dialog>`, named by its heading, and its close guard. While busy, all three doors refuse:
 * Escape (the key and the browser's close request, a repeated one too), the backdrop and the close mark. Nothing lands on `body`.
 */
describe('nas-dialog', () => {
  const proto = HTMLDialogElement.prototype;
  const own = { showModal: proto.showModal, show: proto.show, close: proto.close };
  const shown: string[] = [];

  beforeEach(() => {
    shown.length = 0;
    proto.showModal = function (this: HTMLDialogElement) {
      shown.push('modal');
      this.setAttribute('open', '');
    };
    proto.show = function (this: HTMLDialogElement) {
      shown.push('beside');
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => Object.assign(proto, own));

  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const dialog = el.querySelector<HTMLDialogElement>('[data-testid="rename"]')!;
    return { host: fixture.componentInstance, el, settle, dialog };
  };

  /** What the browser does on Escape: the key, then (when its default is not prevented) a cancelable close request. */
  const escape = (dialog: HTMLDialogElement) => {
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    dialog.dispatchEvent(key);
    if (key.defaultPrevented) return;
    const cancel = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(cancel);
    if (!cancel.defaultPrevented) dialog.close();
  };

  it('opens modal, is named by its heading, and carries its test id, its title and its close mark', async () => {
    const { host, el, settle, dialog } = await render();
    expect(el.querySelector('nas-dialog')!.className, 'closed, it is no item of the row or column it is written in').toBe('contents');
    host.dialog().show();
    await settle();
    expect(shown).toEqual(['modal']);
    expect(host.dialog().open()).toBe(true);
    const title = el.querySelector('[data-testid="rename-title"]')!;
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
    expect(title.textContent).toContain('Rename the source');
    expect(el.querySelector('[data-testid="rename-close"]')).not.toBeNull();
    expect(dialog.querySelector('[data-part="dialog-actions"] button')?.textContent).toContain('Rename');
    expect(host.events).toEqual(['opened']);
  });

  it('closes by Escape, the backdrop and the close mark when it is not busy', async () => {
    const { host, el, settle, dialog } = await render();
    for (const door of ['escape', 'backdrop', 'close'] as const) {
      host.dialog().show();
      await settle();
      if (door === 'escape') escape(dialog);
      if (door === 'backdrop') {
        const submit = dialog.querySelector<HTMLButtonElement>('[data-part="dialog-backdrop"] button')!;
        const press = new MouseEvent('click', { bubbles: true, cancelable: true });
        submit.dispatchEvent(press);
        if (!press.defaultPrevented) dialog.close();
      }
      if (door === 'close') el.querySelector<HTMLButtonElement>('[data-testid="rename-close"]')!.click();
      await settle();
      expect(host.dialog().open(), door).toBe(false);
    }
    expect(host.events).toEqual(['opened', 'closed', 'opened', 'closed', 'opened', 'closed']);
  });

  it('refuses all three doors while busy, a repeated Escape too', async () => {
    const { host, el, settle, dialog } = await render();
    host.dialog().show();
    host.busy.set(true);
    await settle();
    escape(dialog);
    escape(dialog);
    const request = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(request);
    expect(request.defaultPrevented).toBe(true);
    const backdrop = dialog.querySelector<HTMLButtonElement>('[data-part="dialog-backdrop"] button')!;
    expect(backdrop.disabled).toBe(true);
    const close = el.querySelector<HTMLButtonElement>('[data-testid="rename-close"]')!;
    expect(close.disabled).toBe(true);
    close.click();
    await settle();
    expect(host.dialog().open()).toBe(true);
    expect(dialog.getAttribute('aria-busy')).toBe('true');
    host.busy.set(false);
    await settle();
    escape(dialog);
    await settle();
    expect(host.dialog().open()).toBe(false);
  });

  it('not closable: it has no close mark and refuses Escape and the backdrop, a repeated Escape too; its own button closes it', async () => {
    const { host, el, settle, dialog } = await render();
    host.closable.set(false);
    host.dialog().show();
    await settle();
    expect(el.querySelector('[data-testid="rename-close"]'), 'no close mark is drawn').toBeNull();
    escape(dialog);
    escape(dialog);
    const request = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(request);
    expect(request.defaultPrevented).toBe(true);
    const backdrop = dialog.querySelector<HTMLButtonElement>('[data-part="dialog-backdrop"] button')!;
    expect(backdrop.disabled).toBe(true);
    const press = new MouseEvent('click', { bubbles: true, cancelable: true });
    backdrop.dispatchEvent(press);
    await settle();
    expect(host.dialog().open()).toBe(true);
    expect(dialog.hasAttribute('aria-busy'), 'held, and not busy').toBe(false);
    host.dialog().close();
    await settle();
    expect(host.dialog().open(), "the page's own close").toBe(false);
    expect(host.events).toEqual(['opened', 'closed']);
  });

  it('with closeOnOutsideClick off, the backdrop is refused alone: Escape and the close mark still close it', async () => {
    const { host, el, settle, dialog } = await render();
    host.closeOnOutsideClick.set(false);
    for (const door of ['escape', 'close'] as const) {
      host.dialog().show();
      await settle();
      const backdrop = dialog.querySelector<HTMLButtonElement>('[data-part="dialog-backdrop"] button')!;
      expect(backdrop.disabled, door).toBe(true);
      const press = new MouseEvent('click', { bubbles: true, cancelable: true });
      backdrop.dispatchEvent(press);
      await settle();
      expect(host.dialog().open(), `${door}: the backdrop was refused`).toBe(true);
      if (door === 'escape') escape(dialog);
      else el.querySelector<HTMLButtonElement>('[data-testid="rename-close"]')!.click();
      await settle();
      expect(host.dialog().open(), door).toBe(false);
    }
  });

  it('closable again, its three doors open; busy still holds a dialog that is closable', async () => {
    const { host, el, settle, dialog } = await render();
    host.closable.set(false);
    host.dialog().show();
    await settle();
    host.closable.set(true);
    await settle();
    expect(el.querySelector('[data-testid="rename-close"]')).not.toBeNull();
    host.busy.set(true);
    await settle();
    escape(dialog);
    expect(host.dialog().open()).toBe(true);
    host.busy.set(false);
    await settle();
    escape(dialog);
    await settle();
    expect(host.dialog().open()).toBe(false);
  });

  it('its own buttons stand in the header before the close mark, by their part', async () => {
    const { host, el, settle } = await render();
    host.dialog().show();
    await settle();
    const actions = el.querySelector('[data-testid="rename"] [data-part="band-actions"]')!;
    const history = actions.querySelector('[data-testid="rename-history"]')!;
    const close = el.querySelector('[data-testid="rename-close"]')!;
    expect(history.textContent).toBe('History');
    expect(history.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING, 'the close mark comes last').toBeTruthy();
  });

  it('sets nothing on the page body as it opens and closes', async () => {
    const { host, settle } = await render();
    const before = document.body.getAttributeNames().map((name) => `${name}=${document.body.getAttribute(name)}`);
    host.dialog().show();
    await settle();
    host.dialog().close();
    await settle();
    expect(document.body.getAttributeNames().map((name) => `${name}=${document.body.getAttribute(name)}`)).toEqual(before);
  });

  it('carries its own live region from its first render', async () => {
    const { dialog } = await render();
    expect(dialog.querySelector('[data-part="live-region"] [role="status"]')).not.toBeNull();
    expect(dialog.querySelector('[data-part="live-region"] [role="alert"]')).not.toBeNull();
  });
});

/** THE SIDE PANEL: at its edge, modal or beside the page; Escape closes a panel beside the page while focus is in it. */
describe('nas-side-panel', () => {
  const proto = HTMLDialogElement.prototype;
  const own = { showModal: proto.showModal, show: proto.show, close: proto.close };
  const shown: string[] = [];

  beforeEach(() => {
    shown.length = 0;
    proto.showModal = function (this: HTMLDialogElement) {
      shown.push('modal');
      this.setAttribute('open', '');
    };
    proto.show = function (this: HTMLDialogElement) {
      shown.push('beside');
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => Object.assign(proto, own));

  it('opens modal at its edge by default, named by its heading', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const panel = (fixture.nativeElement as HTMLElement).querySelector<HTMLDialogElement>('[data-testid="filters"]')!;
    fixture.componentInstance.panel().show();
    fixture.detectChanges();
    expect(shown).toEqual(['modal']);
    expect(panel.classList.contains('modal-start')).toBe(true);
    expect(panel.getAttribute('aria-labelledby')).toBe(panel.querySelector('[data-testid="filters-title"]')!.id);
    expect(panel.querySelector('[data-part="side-panel-backdrop"]')).not.toBeNull();
  });

  it('its header takes a button before the heading and buttons before the close mark', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const panel = (fixture.nativeElement as HTMLElement).querySelector<HTMLDialogElement>('[data-testid="filters"]')!;
    fixture.componentInstance.panel().show();
    fixture.detectChanges();
    const back = panel.querySelector<HTMLButtonElement>('[data-part="band-icon"] [data-testid="filters-back"]')!;
    const title = panel.querySelector('[data-testid="filters-title"]')!;
    const reset = panel.querySelector('[data-part="band-actions"] [data-testid="filters-reset"]')!;
    const close = panel.querySelector('[data-testid="filters-close"]')!;
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING, 'the back button leads the heading').toBeTruthy();
    expect(title.compareDocumentPosition(reset) & Node.DOCUMENT_POSITION_FOLLOWING, 'its buttons follow the heading').toBeTruthy();
    expect(reset.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING, 'the close mark comes last').toBeTruthy();
    back.click();
    expect(fixture.componentInstance.events).toContain('back');
  });

  it("each width is the host's --nas-side-panel-width where one is set, and its own otherwise", async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const box = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[data-testid="filters"] [data-part="side-panel"]')!;
    const widths: Record<NasSidePanelWidth, string> = { sm: '20rem', md: '24rem', lg: '32rem', xl: '40rem' };
    for (const [width, own] of Object.entries(widths) as [NasSidePanelWidth, string][]) {
      fixture.componentInstance.width.set(width);
      fixture.detectChanges();
      expect(box.classList.contains(`w-[var(--nas-side-panel-width,${own})]`), width).toBe(true);
      expect(box.classList.contains('max-w-full'), 'never wider than the screen').toBe(true);
    }
  });

  it('beside the page: no backdrop, the page stays usable, and Escape closes it', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.modal.set(false);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const panel = el.querySelector<HTMLDialogElement>('[data-testid="filters"]')!;
    fixture.componentInstance.panel().show();
    fixture.detectChanges();
    expect(shown).toEqual(['beside']);
    expect(panel.querySelector('[data-part="side-panel-backdrop"]')).toBeNull();
    expect(panel.classList.contains('pointer-events-none')).toBe(true);
    panel.querySelector('p')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.panel().open()).toBe(false);
  });

  it('beside the page: an Escape in a dialog opened from the panel is that dialog’s, and the panel stays', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.modal.set(false);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.panel().show();
    fixture.componentInstance.inner().show();
    fixture.detectChanges();
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    el.querySelector('[data-testid="inside"]')!.dispatchEvent(escape);
    fixture.detectChanges();
    expect(escape.defaultPrevented, "the browser's own close of the dialog is left to run").toBe(false);
    expect(fixture.componentInstance.panel().open()).toBe(true);
  });
});

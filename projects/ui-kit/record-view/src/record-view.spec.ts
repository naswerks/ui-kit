import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import { NasRecordView } from './record-view';

/** A page's View modal: a record's name and id, one section, an act beside Close. */
@Component({
  imports: [NasRecordView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <nas-record-view
    heading="Nia New"
    subheading="nia@example.com"
    (opened)="events.push('opened')"
    (closed)="events.push('closed')"
  >
    <span view-badges class="badge badge-sm">guest</span>
    <section class="card bg-base-200"><p>Joined in May.</p></section>
    <button view-actions type="button" class="btn btn-primary btn-sm">Edit</button>
  </nas-record-view>`,
})
class ViewHost {
  readonly view = viewChild.required(NasRecordView);
  readonly events: string[] = [];
}

/**
 * THE VIEW MODAL: its dialog is named by its heading (`aria-labelledby` the band's
 * title), and its open state has the one shape every part that opens has — `open` read-only, `show()`, `close()`, and the
 * `opened` and `closed` outputs.
 */
describe('nas-record-view', () => {
  const proto = HTMLDialogElement.prototype;
  const own = { showModal: proto.showModal, close: proto.close };

  beforeEach(() => {
    // jsdom draws no modal dialog: showModal and close set only what a browser's would, for this file alone.
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  afterEach(() => {
    proto.showModal = own.showModal;
    proto.close = own.close;
  });

  const render = async () => {
    const fixture = TestBed.createComponent(ViewHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    return { fixture, el, host: fixture.componentInstance, dialog: el.querySelector('dialog') as HTMLDialogElement, settle };
  };

  it("the dialog is named by its heading: aria-labelledby is the band title's id", async () => {
    const { dialog } = await render();
    const id = dialog.getAttribute('aria-labelledby');
    expect(id).toBeTruthy();
    const heading = dialog.ownerDocument.getElementById(id!) ?? dialog.querySelector(`#${id}`);
    expect(heading?.tagName).toBe('H3');
    expect(heading?.textContent?.trim()).toBe('Nia New');
  });

  it('one shape for open: open is read-only, show() opens and says opened, closing says closed', async () => {
    const { host, dialog, settle } = await render();
    const view = host.view();
    expect(view.open()).toBe(false);
    expect('set' in view.open, 'a read-only signal: nothing outside writes it').toBe(false);
    view.show();
    await settle();
    expect([view.open(), dialog.hasAttribute('open')]).toEqual([true, true]);
    view.show();
    expect(host.events, 'a second show() opens nothing new').toEqual(['opened']);
    view.close();
    await settle();
    expect([view.open(), dialog.hasAttribute('open')]).toEqual([false, false]);
    expect(host.events).toEqual(['opened', 'closed']);
  });

  it("the Close button and the band's close mark close it", async () => {
    const { host, el, settle } = await render();
    for (const press of ['[data-part="modal-band"] button[aria-label="Close"]', '.modal-action > button:last-child']) {
      host.view().show();
      await settle();
      (el.querySelector(press) as HTMLButtonElement).click();
      await settle();
      expect(host.view().open(), press).toBe(false);
    }
  });

  it("the backdrop is the pointer's way out alone: no Tab stop, and no Close a screen reader hears a third time", async () => {
    const { el } = await render();
    const backdrop = el.querySelector('.modal-backdrop button')!;
    expect([backdrop.getAttribute('tabindex'), backdrop.getAttribute('aria-hidden')]).toEqual(['-1', 'true']);
  });

  it('carries its own live region from its first render, as every dialog of the kit does', async () => {
    const { dialog } = await render();
    expect(dialog.querySelector('[data-part="live-region"] [role="status"]')).not.toBeNull();
  });

  it('renders as its golden: open, its badges, a section and an act', async () => {
    const { host, el, settle } = await render();
    host.view().show();
    await settle();
    expectGolden(goldenPath('ui', 'record-view--open.html'), serializeForGolden(el));
  });
});

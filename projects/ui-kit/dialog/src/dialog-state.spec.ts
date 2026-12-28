import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasRecordView } from '@naswerks/ui-kit/record-view';
import { NasSidePanel } from '@naswerks/ui-kit/side-panel';
import { NasDialog } from './dialog';

@Component({
  imports: [NasDialog, NasRecordView, NasSidePanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nas-dialog heading="Rename" testId="dialog" (opened)="said.push('opened')" (closed)="said.push('closed')" />
    <nas-side-panel heading="Filters" testId="panel" (opened)="said.push('opened')" (closed)="said.push('closed')" />
    <nas-record-view heading="Avery Lane" testId="view" (opened)="said.push('opened')" (closed)="said.push('closed')" />
  `,
})
class Host {
  readonly dialog = viewChild.required(NasDialog);
  readonly panel = viewChild.required(NasSidePanel);
  readonly view = viewChild.required(NasRecordView);
  readonly said: string[] = [];
}

/**
 * A BROWSER SAYS A DIALOG CLOSED IN A LATER TASK, so a part closed and shown again at once hears the first close while it is open.
 * Every part on a `<dialog>` says each change once and in order, and `open()` is what is on the screen.
 */
describe('the parts on a <dialog>, whose close event comes late', () => {
  const proto = HTMLDialogElement.prototype;
  const own = { showModal: proto.showModal, close: proto.close };

  beforeEach(() => {
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      setTimeout(() => this.dispatchEvent(new Event('close')), 0);
    };
  });
  afterEach(() => Object.assign(proto, own));

  const later = () => new Promise((done) => setTimeout(done, 0));

  for (const name of ['dialog', 'panel', 'view'] as const) {
    it(`${name}: focus is inside as it opens, in a browser that left it on the page too`, () => {
      const fixture = TestBed.createComponent(Host);
      document.body.appendChild(fixture.nativeElement);
      fixture.detectChanges();
      fixture.componentInstance[name]().show();
      expect(document.activeElement?.getAttribute('data-testid')).toBe(`${name}-close`);
      fixture.nativeElement.remove();
    });

    it(`${name}: closed and shown again at once, it is open, and says closed then opened`, async () => {
      const fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
      const { said, [name]: part } = fixture.componentInstance;
      const dialog = (fixture.nativeElement as HTMLElement).querySelector<HTMLDialogElement>(`[data-testid="${name}"]`)!;
      part().show();
      part().close();
      part().show();
      await later();
      expect([part().open(), dialog.open], 'open, as the screen shows it').toEqual([true, true]);
      expect(said).toEqual(['opened', 'closed', 'opened']);
      part().close();
      part().show();
      part().close();
      await later();
      expect([part().open(), dialog.open]).toEqual([false, false]);
      expect(said, 'each close said once').toEqual(['opened', 'closed', 'opened', 'closed', 'opened', 'closed']);
    });
  }
});

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import { NasDialog } from '@naswerks/ui-kit/dialog';
import { NasRecordView } from '@naswerks/ui-kit/record-view';
import { NasSidePanel } from '@naswerks/ui-kit/side-panel';
import { NasModalBand, type NasHeadingLevel } from './modal-band';

/** A dialog's band: a title, what it acts on, a version badge, and its close mark. */
@Component({
  imports: [NasModalBand],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-modal-band
    [heading]="'Add content'"
    [context]="'Payments platform docs'"
    [level]="level()"
    [dismissHidden]="closeHidden()"
    (dismiss)="dismissed.set(dismissed() + 1)"
  >
    <span band-badges class="badge badge-sm">v2</span>
    @if (edits()) {
      <button band-actions type="button" class="btn btn-ghost btn-sm">Edit</button>
    }
  </nas-modal-band>`,
})
class BandHost {
  readonly level = signal<NasHeadingLevel>(3);
  readonly dismissed = signal(0);
  readonly closeHidden = signal(false);
  readonly edits = signal(false);
}

/** Dialogs a page writes itself, each with a band: some named by the page, some by nobody; a band in no dialog; the kit's own. */
@Component({
  imports: [NasDialog, NasModalBand, NasRecordView, NasSidePanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog data-testid="bare" class="modal">
      @if (drawn()) {
        <nas-modal-band [heading]="title()" [level]="level()" />
      }
    </dialog>
    <div data-testid="dialog" role="dialog"><nas-modal-band heading="Add content" /></div>
    <div data-testid="alertdialog" role="alertdialog"><nas-modal-band heading="Add content" /></div>
    <dialog data-testid="labeled" aria-label="Add a document"><nas-modal-band heading="Add content" /></dialog>
    <dialog data-testid="labelledby" aria-labelledby="own">
      <h2 id="own">Add a document</h2>
      <nas-modal-band heading="Add content" />
    </dialog>
    <section data-testid="pane"><nas-modal-band heading="Add content" /></section>
    <nas-dialog heading="Rename" testId="kit-dialog" />
    <nas-side-panel heading="Filters" testId="kit-panel" />
    <nas-record-view heading="Avery Lane" testId="kit-view" />
  `,
})
class DialogsHost {
  readonly drawn = signal(true);
  readonly title = signal('Add content');
  readonly level = signal<NasHeadingLevel>(3);
}

/**
 * THE MODAL BAND: its title is the one heading, at the level the dialog gives it (`h3` by
 * default), with an id a dialog names itself by; its badges and its context line are NO headings (no `role="heading"`), the
 * AI page reader reading them by their parts (`band-badges`, `band-context`).
 */
describe('nas-modal-band', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(BandHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    return { el, host: fixture.componentInstance, settle };
  };

  it('the title is the one heading, an h3 with an id of its own; badges and context are no headings, each by its part', async () => {
    const { el } = await render();
    const headings = [...el.querySelectorAll('h1, h2, h3, h4, h5, h6, [role="heading"]')];
    expect(headings.map((h) => h.tagName)).toEqual(['H3']);
    expect(headings[0].id).toMatch(/^nas-modal-band-\d+-title$/);
    expect(el.querySelector('[aria-level]'), 'no level off a heading').toBeNull();
    expect(el.querySelector('[data-part="band-badges"]')?.textContent?.trim()).toBe('v2');
    expect(el.querySelector('[data-part="band-context"]')?.textContent?.trim()).toBe('Payments platform docs');
  });

  it("the level is the dialog's: one heading at that level, the same look and id", async () => {
    const { el, host, settle } = await render();
    const before = el.querySelector('h3')!;
    const [cls, id] = [before.className, before.id];
    for (const level of [1, 2, 4, 5, 6] as NasHeadingLevel[]) {
      host.level.set(level);
      await settle();
      const heading = el.querySelector(`h${level}`) as HTMLElement;
      expect(heading?.textContent?.trim(), `h${level}`).toBe('Add content');
      expect([heading.className, heading.id], `h${level}`).toEqual([cls, id]);
      expect(el.querySelectorAll('h1, h2, h3, h4, h5, h6').length).toBe(1);
    }
  });

  it('the close mark is a named type="button" that dismisses', async () => {
    const { el, host } = await render();
    const close = el.querySelector('button[aria-label="Close"]') as HTMLButtonElement;
    expect(close.getAttribute('type')).toBe('button');
    close.click();
    expect(host.dismissed()).toBe(1);
  });

  it('with its close mark hidden it draws none, and a dialog still reads its title', async () => {
    const { el, host, settle } = await render();
    host.closeHidden.set(true);
    await settle();
    expect(el.querySelector('button[aria-label="Close"]')).toBeNull();
    expect(el.querySelector('h3')?.textContent?.trim()).toBe('Add content');
    host.closeHidden.set(false);
    await settle();
    expect(el.querySelector('button[aria-label="Close"]')).not.toBeNull();
  });

  it('its own buttons are a part of the header, before the close mark; with none the part holds nothing', async () => {
    const { el, host, settle } = await render();
    const actions = el.querySelector('[data-part="band-actions"]')!;
    expect(actions.childElementCount, 'empty, so its class hides it').toBe(0);
    expect(actions.classList.contains('empty:hidden')).toBe(true);
    host.edits.set(true);
    await settle();
    const edit = actions.querySelector('button')!;
    expect(edit.textContent).toBe('Edit');
    const close = el.querySelector('button[aria-label="Close"]')!;
    expect(edit.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('renders as its golden: a title, its badge and its context', async () => {
    const { el } = await render();
    expectGolden(goldenPath('ui', 'modal-band--badges.html'), serializeForGolden(el));
  });
});

/** THE BAND NAMES THE DIALOG IT HEADS, where nobody else has, and takes its name back as it leaves. */
describe('nas-modal-band names its dialog', () => {
  const render = async (drawn = true) => {
    const fixture = TestBed.createComponent(DialogsHost);
    fixture.componentInstance.drawn.set(drawn);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await settle();
    const by = (id: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
    /** The words an element's `aria-labelledby` names it by, id by id. */
    const names = (id: string) =>
      (by(id).getAttribute('aria-labelledby') ?? '')
        .split(' ')
        .filter(Boolean)
        .map((one) => (fixture.nativeElement as HTMLElement).querySelector(`[id="${one}"]`)?.textContent?.trim());
    return { host: fixture.componentInstance, settle, by, names };
  };

  it('a dialog a page writes is named by its band: a <dialog>, a role="dialog" and a role="alertdialog"', async () => {
    const { names } = await render();
    for (const id of ['bare', 'dialog', 'alertdialog']) expect(names(id), id).toEqual(['Add content']);
  });

  it('a dialog with a name of its own keeps it, alone', async () => {
    const { by, names } = await render();
    expect([by('labeled').getAttribute('aria-label'), by('labeled').hasAttribute('aria-labelledby')]).toEqual(['Add a document', false]);
    expect(names('labelledby')).toEqual(['Add a document']);
  });

  it('a band in no dialog names nothing', async () => {
    const { by } = await render();
    for (let at: Element | null = by('pane'); at; at = at.parentElement) expect(at.hasAttribute('aria-labelledby')).toBe(false);
  });

  it('a band drawn later names its dialog, still does as its heading and its level change, and takes the name back as it leaves', async () => {
    const { host, settle, by, names } = await render(false);
    expect(by('bare').hasAttribute('aria-labelledby')).toBe(false);
    host.drawn.set(true);
    await settle();
    expect(names('bare')).toEqual(['Add content']);
    host.title.set('Add a page');
    host.level.set(2);
    await settle();
    expect(names('bare')).toEqual(['Add a page']);
    host.drawn.set(false);
    await settle();
    expect(by('bare').hasAttribute('aria-labelledby')).toBe(false);
  });

  it("the kit's own dialog, side panel and record view are each named once", async () => {
    const { names } = await render();
    expect([names('kit-dialog'), names('kit-panel'), names('kit-view')]).toEqual([['Rename'], ['Filters'], ['Avery Lane']]);
  });
});

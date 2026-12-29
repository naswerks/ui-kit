import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasConfirm } from './confirm';
import type { NasConfirmOutcome } from './confirm-options';

/** Lets the confirmation render and its after-render open run. */
const settle = async () => {
  await TestBed.inject(NasConfirm);
  for (let i = 0; i < 3; i++) {
    TestBed.tick();
    await new Promise((done) => setTimeout(done, 0));
  }
};

const dialog = () => document.querySelector<HTMLDialogElement>('nas-confirm-dialog dialog');
const byId = <T extends Element>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);

/**
 * THE CONFIRMATION RUNS ITS ACT. It stays open while the act runs (busy, a second press refused, its doors held), shows the act's
 * failure inside and stays open, and closes when the act succeeds; it holds the act until it is ready and until its phrase is typed;
 * it lists what else the act reaches, five and then "and N more".
 */
describe('NasConfirm', () => {
  const proto = HTMLDialogElement.prototype;
  const own = { showModal: proto.showModal, close: proto.close };

  beforeEach(() => {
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
    Object.assign(proto, own);
    document.querySelectorAll('nas-confirm-dialog').forEach((el) => el.remove());
  });

  it('asks, and answers confirmed when the act is pressed; Cancel answers not confirmed', async () => {
    const confirm = TestBed.inject(NasConfirm);
    const yes = confirm.ask({ heading: 'Archive the note', act: 'Archive', testId: 'archive' });
    await settle();
    expect(dialog()?.hasAttribute('open')).toBe(true);
    expect(byId('archive-title')?.textContent).toContain('Archive the note');
    byId<HTMLButtonElement>('archive-confirm')!.click();
    await settle();
    expect(await yes).toEqual({ confirmed: true, result: undefined });
    expect(document.querySelector('nas-confirm-dialog')).toBeNull();

    const no = confirm.ask({ heading: 'Archive the note', act: 'Archive', testId: 'archive' });
    await settle();
    byId<HTMLButtonElement>('archive-cancel')!.click();
    await settle();
    expect(await no).toEqual({ confirmed: false });
  });

  it('runs the act while open: busy, a second press refused, the doors held; it closes on success with the result', async () => {
    let finish: (value: string) => void = () => undefined;
    let runs = 0;
    const answer = TestBed.inject(NasConfirm).ask({
      heading: 'Delete the source',
      act: 'Delete',
      danger: true,
      testId: 'delete',
      run: () => {
        runs += 1;
        return new Promise<string>((done) => (finish = done));
      },
    });
    await settle();
    const act = byId<HTMLButtonElement>('delete-confirm')!;
    expect(act.classList.contains('btn-error')).toBe(true);
    act.click();
    await settle();
    act.click();
    await settle();
    expect(runs).toBe(1);
    expect(dialog()?.getAttribute('aria-busy')).toBe('true');
    expect(act.getAttribute('aria-disabled')).toBe('true');
    expect(byId<HTMLButtonElement>('delete-close')!.disabled).toBe(true);
    byId<HTMLButtonElement>('delete-cancel')!.click();
    await settle();
    expect(dialog()?.hasAttribute('open')).toBe(true);
    finish('deleted');
    await settle();
    expect(await answer).toEqual({ confirmed: true, result: 'deleted' });
  });

  it("shows the act's failure inside and stays open; a press again runs it again", async () => {
    let attempt = 0;
    const answer = TestBed.inject(NasConfirm).ask({
      heading: 'Revoke the key',
      act: 'Revoke',
      testId: 'revoke',
      run: async () => {
        attempt += 1;
        if (attempt === 1) throw new Error('The key is in use.');
        return 'revoked';
      },
    });
    await settle();
    byId<HTMLButtonElement>('revoke-confirm')!.click();
    await settle();
    const failure = document.querySelector('[data-part="confirm-failure"]');
    expect(failure?.getAttribute('role')).toBe('alert');
    expect(failure?.textContent).toContain('The key is in use.');
    expect(dialog()?.hasAttribute('open')).toBe(true);
    byId<HTMLButtonElement>('revoke-confirm')!.click();
    await settle();
    expect(await answer).toEqual({ confirmed: true, result: 'revoked' });
  });

  it('holds the act until it is ready: a signal, and a promise', async () => {
    const ready = signal(false);
    let outcome: NasConfirmOutcome | null = null;
    void TestBed.inject(NasConfirm)
      .ask({ heading: 'Move the items', act: 'Move', ready, testId: 'move' })
      .then((o) => (outcome = o));
    await settle();
    const act = byId<HTMLButtonElement>('move-confirm')!;
    expect(act.getAttribute('aria-disabled')).toBe('true');
    expect(document.querySelector('[data-part="confirm-loading"]')?.getAttribute('role')).toBe('status');
    act.click();
    await settle();
    expect(outcome).toBeNull();
    ready.set(true);
    await settle();
    expect(act.getAttribute('aria-disabled')).toBeNull();
    act.click();
    await settle();
    expect(outcome).toEqual({ confirmed: true, result: undefined });

    let load: () => void = () => undefined;
    const loaded = new Promise<void>((done) => (load = done));
    void TestBed.inject(NasConfirm).ask({ heading: 'Move the items', act: 'Move', ready: loaded, testId: 'move' });
    await settle();
    expect(byId('move-confirm')!.getAttribute('aria-disabled')).toBe('true');
    load();
    await settle();
    expect(byId('move-confirm')!.getAttribute('aria-disabled')).toBeNull();
  });

  it('refuses the act until the phrase is typed exactly', async () => {
    let outcome: NasConfirmOutcome | null = null;
    void TestBed.inject(NasConfirm)
      .ask({ heading: 'Erase the workspace', act: 'Erase', danger: true, phrase: 'erase lab', testId: 'erase' })
      .then((o) => (outcome = o));
    await settle();
    const box = byId<HTMLInputElement>('erase-phrase')!;
    expect(document.querySelector(`label[for="${box.id}"]`)?.textContent).toContain('Type erase lab to confirm');
    const act = byId<HTMLButtonElement>('erase-confirm')!;
    box.value = 'erase la';
    box.dispatchEvent(new Event('input'));
    await settle();
    act.click();
    await settle();
    expect(outcome).toBeNull();
    box.value = 'erase lab';
    box.dispatchEvent(new Event('input'));
    await settle();
    act.click();
    await settle();
    expect(outcome).toEqual({ confirmed: true, result: undefined });
  });

  it('with phraseAnyCase the phrase is taken in capital or small letters, and an accent is still another letter', async () => {
    let outcome: NasConfirmOutcome | null = null;
    void TestBed.inject(NasConfirm)
      .ask({ heading: 'Erase the workspace', act: 'Erase', danger: true, phrase: 'Erase Lab', phraseAnyCase: true, testId: 'erase' })
      .then((o) => (outcome = o));
    await settle();
    const box = byId<HTMLInputElement>('erase-phrase')!;
    const act = byId<HTMLButtonElement>('erase-confirm')!;
    box.value = 'érase lab';
    box.dispatchEvent(new Event('input'));
    await settle();
    expect(act.getAttribute('aria-disabled'), 'an accent does not match').toBe('true');
    box.value = 'ERASE lab';
    box.dispatchEvent(new Event('input'));
    await settle();
    expect(act.getAttribute('aria-disabled')).toBeNull();
    act.click();
    await settle();
    expect(outcome).toEqual({ confirmed: true, result: undefined });
  });

  it('without phraseAnyCase a phrase in other capitals is refused', async () => {
    let outcome: NasConfirmOutcome | null = null;
    void TestBed.inject(NasConfirm)
      .ask({ heading: 'Erase the workspace', act: 'Erase', danger: true, phrase: 'Erase Lab', testId: 'erase' })
      .then((o) => (outcome = o));
    await settle();
    const box = byId<HTMLInputElement>('erase-phrase')!;
    const act = byId<HTMLButtonElement>('erase-confirm')!;
    box.value = 'erase lab';
    box.dispatchEvent(new Event('input'));
    await settle();
    expect(act.getAttribute('aria-disabled')).toBe('true');
    act.click();
    await settle();
    expect(outcome).toBeNull();
  });

  it('lists five of what else the act reaches, then "and N more", which opens the rest', async () => {
    const affected = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf'];
    void TestBed.inject(NasConfirm).ask({ heading: 'Delete the tag', act: 'Delete', affected, testId: 'tag' });
    await settle();
    const items = () => Array.from(document.querySelectorAll('[data-part="confirm-affected"] li')).map((li) => li.textContent?.trim());
    expect(items()).toEqual(affected.slice(0, 5));
    const more = document.querySelector<HTMLButtonElement>('[data-part="confirm-more"]')!;
    expect(more.textContent?.trim()).toBe('and 2 more');
    expect(more.getAttribute('aria-expanded')).toBe('false');
    expect(more.getAttribute('aria-controls')).toBe(document.querySelector('[data-part="confirm-affected"]')!.id);
    more.click();
    await settle();
    expect(items()).toEqual(affected);
    expect(more.getAttribute('aria-expanded')).toBe('true');
  });
});

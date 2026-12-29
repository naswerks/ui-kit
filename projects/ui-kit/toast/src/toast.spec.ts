import { ChangeDetectionStrategy, Component, ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { tearDownFakeClock } from '../../test-support/leave-fake-clock';
import { provideUiKit } from '@naswerks/ui-kit/core';
import { NasToast } from './toast';
import { NasToastHost } from './toast-host';

@Component({
  imports: [NasToastHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-toast-host />`,
})
class Page {}

/** A page with a second host of its own, which comes and goes. */
@Component({
  imports: [NasToastHost],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section data-host="first"><nas-toast-host /></section>
    @if (second()) {
      <section data-host="second"><nas-toast-host /></section>
    }`,
})
class TwoHosts {
  readonly second = signal(true);
}

/**
 * THE TOASTS: by id, never touching one another; an error stays; a timed toast waits while the pointer or focus is on it; the
 * waiting kind shows its bar, stays its least time, turns into a failure that stays, and says it is still running; every toast
 * is read aloud.
 */
describe('NasToast and nas-toast-host', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(tearDownFakeClock);

  const render = () => {
    const fixture = TestBed.createComponent(Page);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const toasts = () => Array.from(el.querySelectorAll<HTMLElement>('[data-part="toast"]'));
    const words = () => toasts().map((t) => t.querySelector('[data-part="toast-message"], [data-part="toast-press"]')?.textContent?.trim());
    const settle = () => {
      TestBed.tick();
      fixture.detectChanges();
    };
    return { el, toasts, words, settle, service: TestBed.inject(NasToast) };
  };

  it('shows, updates, replaces and closes by id, and one never touches another', () => {
    const { words, settle, service } = render();
    const a = service.info('Indexing queued');
    const b = service.success('Saved');
    settle();
    expect(words()).toEqual(['Indexing queued', 'Saved']);
    expect(service.update(a, { message: 'Indexing 3 of 9' })).toBe(true);
    settle();
    expect(words()).toEqual(['Indexing 3 of 9', 'Saved']);
    service.replace(b, { message: 'Saved again', kind: 'success' });
    settle();
    expect(words()).toEqual(['Indexing 3 of 9', 'Saved again']);
    service.close(a);
    settle();
    expect(words()).toEqual(['Saved again']);
    expect(service.update(a, { message: 'gone' })).toBe(false);
  });

  it('closes a note after the kit time, and an error stays until it is closed', () => {
    const { words, settle, service, el } = render();
    service.info('Heads up');
    const error = service.error('Ingestion failed', { testId: 'failed' });
    settle();
    vi.advanceTimersByTime(4999);
    settle();
    expect(words()).toEqual(['Heads up', 'Ingestion failed']);
    vi.advanceTimersByTime(1);
    settle();
    expect(words()).toEqual(['Ingestion failed']);
    vi.advanceTimersByTime(60_000);
    settle();
    expect(words()).toEqual(['Ingestion failed']);
    el.querySelector<HTMLButtonElement>('[data-testid="failed-close"]')!.click();
    settle();
    expect(words()).toEqual([]);
    expect(error).toMatch(/^nas-toast-/);
  });

  it('waits while the pointer or focus is on a toast, and its time runs on when they leave', () => {
    const { toasts, words, settle, service } = render();
    service.info('Copied');
    settle();
    vi.advanceTimersByTime(3000);
    toasts()[0]!.dispatchEvent(new Event('mouseenter'));
    vi.advanceTimersByTime(10_000);
    settle();
    expect(words()).toEqual(['Copied']);
    toasts()[0]!.dispatchEvent(new Event('mouseleave'));
    vi.advanceTimersByTime(1999);
    settle();
    expect(words()).toEqual(['Copied']);
    vi.advanceTimersByTime(1);
    settle();
    expect(words()).toEqual([]);

    service.info('Moved');
    settle();
    toasts()[0]!.dispatchEvent(new FocusEvent('focusin'));
    vi.advanceTimersByTime(10_000);
    settle();
    expect(words()).toEqual(['Moved']);
  });

  it('a toast with focus stays while the pointer comes and goes; its time runs on only once neither is on it', () => {
    const { el, toasts, words, settle, service } = render();
    document.body.append(el);
    service.success('Saved', { action: { label: 'Undo', run: () => undefined }, closeAfterMs: 5000, testId: 'saved' });
    settle();
    const undo = el.querySelector<HTMLButtonElement>('[data-testid="saved-action"]')!;
    undo.focus();
    toasts()[0]!.dispatchEvent(new Event('mouseenter'));
    toasts()[0]!.dispatchEvent(new Event('mouseleave'));
    vi.advanceTimersByTime(60_000);
    settle();
    expect(words(), 'the pointer left, focus did not').toEqual(['Saved']);

    toasts()[0]!.dispatchEvent(new Event('mouseenter'));
    undo.blur();
    vi.advanceTimersByTime(60_000);
    settle();
    expect(words(), 'focus left, the pointer did not').toEqual(['Saved']);

    toasts()[0]!.dispatchEvent(new Event('mouseleave'));
    vi.advanceTimersByTime(5000);
    settle();
    expect(words()).toEqual([]);
    el.remove();
  });

  it('a toast with focus stays while the window is away: the page still has its focus there', () => {
    const { el, words, settle, service } = render();
    document.body.append(el);
    service.success('Saved', { action: { label: 'Undo', run: () => undefined }, testId: 'saved' });
    settle();
    const undo = el.querySelector<HTMLButtonElement>('[data-testid="saved-action"]')!;
    undo.focus();
    // A window that loses focus says so to the element that has it, which keeps the page's focus.
    undo.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(document.activeElement).toBe(undo);
    vi.advanceTimersByTime(60_000);
    settle();
    expect(words()).toEqual(['Saved']);
    el.remove();
  });

  it('a toast that takes the place of one with focus on it stays too', () => {
    const { el, words, settle, service } = render();
    document.body.append(el);
    const id = service.success('Saved', { action: { label: 'Undo', run: () => undefined }, testId: 'saved' });
    settle();
    el.querySelector<HTMLButtonElement>('[data-testid="saved-action"]')!.focus();
    service.replace(id, { message: 'Saved again', kind: 'success', action: { label: 'Undo', run: () => undefined } });
    settle();
    vi.advanceTimersByTime(60_000);
    settle();
    expect(words()).toEqual(['Saved again']);
    el.remove();
  });

  it('two toasts shown together are both read aloud', () => {
    const { el, settle, service } = render();
    service.success('Saved');
    service.success('Shared');
    settle();
    vi.advanceTimersByTime(150);
    const polite = el.querySelector('[data-part="live-polite"]')!;
    expect(polite.textContent).toContain('Saved');
    expect(polite.textContent).toContain('Shared');
  });

  it('a second host that leaves takes only itself: the first still speaks', () => {
    const errors: unknown[] = [];
    TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: (e: unknown) => errors.push(e) } }] });
    const fixture = TestBed.createComponent(TwoHosts);
    fixture.detectChanges();
    fixture.componentInstance.second.set(false);
    fixture.detectChanges();
    TestBed.inject(NasToast).success('Saved');
    TestBed.tick();
    vi.advanceTimersByTime(150);
    const first = (fixture.nativeElement as HTMLElement).querySelector('[data-host="first"]')!;
    expect(first.querySelector('[data-part="live-polite"]')?.textContent).toBe('Saved');
    expect(errors).toEqual([]);
  });

  it("the host's test id is on its stack, while there is one", () => {
    const fixture = TestBed.createComponent(NasToastHost);
    fixture.componentRef.setInput('testId', 'toasts');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid]'), 'no toast, no stack').toBeNull();
    TestBed.inject(NasToast).info('Heads up');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="toasts"]')?.getAttribute('data-part')).toBe('toast-stack');
  });

  it('the host changes its times: a provider lower in the tree', () => {
    TestBed.configureTestingModule({ providers: [provideUiKit({ behavior: { toastCloseAfterMs: 1000 } })] });
    const { words, settle, service } = render();
    service.info('Quick');
    settle();
    vi.advanceTimersByTime(1000);
    settle();
    expect(words()).toEqual([]);
  });

  it('the waiting kind: a moving bar, words in place, its least time, then a success that closes', () => {
    const { toasts, words, settle, service } = render();
    const id = service.show({ kind: 'waiting', message: 'Ingesting' });
    settle();
    expect(toasts()[0]!.querySelector('[data-part="toast-progress"]')).not.toBeNull();
    vi.advanceTimersByTime(60_000);
    service.update(id, { message: 'Ingesting 2 of 4' });
    settle();
    expect(words()).toEqual(['Ingesting 2 of 4']);
    service.update(id, { kind: 'success', message: 'Ingested' });
    settle();
    expect(toasts()[0]!.querySelector('[data-part="toast-progress"]')).toBeNull();
    vi.advanceTimersByTime(4999);
    settle();
    expect(words()).toEqual(['Ingested']);
    vi.advanceTimersByTime(1);
    settle();
    expect(words()).toEqual([]);
  });

  it('a waiting toast that turns out fast still stays its least time on screen', () => {
    TestBed.configureTestingModule({ providers: [provideUiKit({ behavior: { toastCloseAfterMs: 500 } })] });
    const { words, settle, service } = render();
    const id = service.show({ kind: 'waiting', message: 'Saving' });
    vi.advanceTimersByTime(200);
    service.update(id, { kind: 'success', message: 'Saved' });
    settle();
    vi.advanceTimersByTime(2799);
    settle();
    expect(words()).toEqual(['Saved']);
    vi.advanceTimersByTime(1);
    settle();
    expect(words()).toEqual([]);
  });

  it('a waiting toast turns into a failure that stays, and says it is still running when nothing comes back', () => {
    const { words, settle, service } = render();
    const slow = service.show({ kind: 'waiting', message: 'Rebuilding.', stillRunningAfterMs: 30_000 });
    settle();
    vi.advanceTimersByTime(30_000);
    settle();
    expect(words()).toEqual(['Rebuilding. Still running.']);
    service.update(slow, { kind: 'error', message: 'The rebuild failed' });
    settle();
    vi.advanceTimersByTime(600_000);
    settle();
    expect(words()).toEqual(['The rebuild failed']);
  });

  it('a toast that holds something to press stays until it is closed: an action, a link, or its own text', () => {
    const { words, settle, service } = render();
    service.success('Saved', { action: { label: 'Undo', run: () => undefined } });
    service.info('Report ready', { link: { label: 'Open', href: '/reports/7' } });
    service.info('Two new messages', { press: () => undefined });
    service.info('Indexing queued');
    settle();
    vi.advanceTimersByTime(60_000);
    settle();
    expect(words()).toEqual(['Saved', 'Report ready', 'Two new messages']);
  });

  it('given a time of its own, a toast with an action closes after it', () => {
    const { words, settle, service } = render();
    service.success('Saved', { action: { label: 'Undo', run: () => undefined }, closeAfterMs: 8000 });
    settle();
    vi.advanceTimersByTime(7999);
    settle();
    expect(words()).toEqual(['Saved']);
    vi.advanceTimersByTime(1);
    settle();
    expect(words()).toEqual([]);
  });

  it('the stack stands at the bottom end of the screen, and a toast comes up into it', () => {
    const { el, settle, service } = render();
    service.info('Moved');
    settle();
    const stack = el.querySelector('[data-part="toast-stack"]')!;
    expect(['toast-bottom', 'toast-end'].every((name) => stack.classList.contains(name))).toBe(true);
    expect(el.querySelector('[data-part="toast"]')!.classList.contains('starting:translate-y-2')).toBe(true);
  });

  it("the kit's setting moves the stack: at the top end a toast comes down into it, and no dock lifts it", () => {
    TestBed.configureTestingModule({ providers: [provideUiKit({ behavior: { toastPosition: 'top-end' } })] });
    const { el, settle, service } = render();
    service.info('Moved');
    settle();
    const stack = el.querySelector('[data-part="toast-stack"]')!;
    expect(['toast-top', 'toast-end'].every((name) => stack.classList.contains(name))).toBe(true);
    expect([...stack.classList].some((name) => name.includes('dock'))).toBe(false);
    expect(el.querySelector('[data-part="toast"]')!.classList.contains('starting:-translate-y-2')).toBe(true);
  });

  it('an action runs its callback, a link goes to its address, and a pressable toast is one button', () => {
    const { el, settle, service } = render();
    const ran: string[] = [];
    service.success('Invoice created', { action: { label: 'View', run: () => ran.push('view') }, testId: 'invoice' });
    service.info('Report ready', { link: { label: 'Open', href: '/reports/7' } });
    service.info('Two new messages', { press: () => ran.push('open') });
    settle();
    el.querySelector<HTMLButtonElement>('[data-testid="invoice-action"]')!.click();
    expect(el.querySelector<HTMLAnchorElement>('[data-part="toast-link"]')!.getAttribute('href')).toBe('/reports/7');
    el.querySelector<HTMLButtonElement>('[data-part="toast-press"]')!.click();
    expect(ran).toEqual(['view', 'open']);
  });

  it('reads each toast aloud: politely, and an error at once', () => {
    const { el, settle, service } = render();
    service.success('Saved');
    settle();
    vi.advanceTimersByTime(150);
    expect(el.querySelector('[data-part="live-polite"]')?.textContent).toBe('Saved');
    service.error('Could not save');
    settle();
    vi.advanceTimersByTime(150);
    expect(el.querySelector('[data-part="live-assertive"]')?.textContent).toBe('Could not save');
  });

  it('a toast with no host on the page after the first render is a mistake, said loudly in development', () => {
    const errors: unknown[] = [];
    TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError: (e: unknown) => errors.push(e) } }] });
    TestBed.inject(NasToast).info('Nobody draws me');
    TestBed.tick();
    expect(String(errors[0])).toMatch(/no nas-toast-host on the page/);
  });
});

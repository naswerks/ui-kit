import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideUiKit } from '@naswerks/ui-kit/core';
import type { NasOption, NasSuggest } from '@naswerks/ui-kit/forms/common';
import { NasCombobox } from './combobox';

const DELAY_MS = 40;
const people = (...names: string[]): NasOption<string>[] => names.map((name) => ({ value: name, label: name }));

/** A host's suggestions it answers by hand: every ask waits until the spec answers it. */
class Asks {
  readonly made: { text: string; signal: AbortSignal; answer: (options: NasOption<string>[]) => void; fail: () => void }[] = [];
  readonly suggest: NasSuggest = (text, signal) =>
    new Promise((resolve, reject) =>
      this.made.push({ text, signal, answer: (options) => resolve(options), fail: () => reject(new Error('offline')) }),
    );
}

@Component({
  imports: [NasCombobox],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-combobox
      label="Person"
      testId="who"
      [suggest]="suggest()"
      typed
      [(value)]="who"
      (query)="queries.push($event)"
      (committed)="committed = committed + 1"
      (typing)="typed = typed + 1"
    />
    <nas-combobox label="Person" testId="loaded" [options]="loadedOptions()" [loading]="loading()" match="given" />
  `,
})
class Grown {
  readonly asks = new Asks();
  readonly suggest = signal(this.asks.suggest);
  readonly who = signal('');
  readonly loading = signal(false);
  readonly loadedOptions = signal<NasOption<string>[]>([]);
  readonly queries: string[] = [];
  committed = 0;
  typed = 0;
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const key = (target: EventTarget, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

/**
 * THE COMBOBOX, GROWN INTO AN AUTOCOMPLETE: suggestions asked of the host a moment after the typing pauses, the earlier ask aborted
 * and its late answer dropped, a loading line while one is out, `query` for a host that loads the options itself, and a row that
 * takes the text as typed.
 */
describe('nas-combobox — suggestions from the host', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideUiKit({ behavior: { suggestDelayMs: DELAY_MS } })] }));

  const render = async () => {
    const fixture = TestBed.createComponent(Grown);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const field = by('who') as HTMLInputElement;
    const type = async (text: string) => {
      field.focus();
      field.value = text;
      field.dispatchEvent(new InputEvent('input', { bubbles: true, data: text.slice(-1), inputType: 'insertText' }));
      fixture.detectChanges();
    };
    const rows = () =>
      [...(by('who-panel')?.querySelectorAll('[role="option"]') ?? [])].map((r) =>
        r.querySelector('[data-part="option-label"]')?.textContent?.trim(),
      );
    return { fixture, host: fixture.componentInstance, by, field, type, rows, done: () => fixture.nativeElement.remove() };
  };

  it('asks once the typing pauses, for the text as it stands, and tells the host through query', async () => {
    const { fixture, host, type, done } = await render();
    for (const text of ['a', 'an', 'ann', 'anne']) await type(text);
    expect(host.asks.made, 'nothing asked while the keys come').toHaveLength(0);
    await pause(DELAY_MS * 2);
    await settle(fixture);
    expect(host.asks.made.map((ask) => ask.text)).toEqual(['anne']);
    expect(host.queries).toEqual(['anne']);
    expect(host.typed, 'each keystroke is typing').toBe(4);
    done();
  });

  it('while an ask is out the box is busy and the list says so; the answer shows as given, never narrowed', async () => {
    const { fixture, host, by, field, type, rows, done } = await render();
    await type('jo');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    expect(field.getAttribute('aria-busy')).toBe('true');
    expect(by('who-panel')?.querySelector('[data-part="list-busy"]')?.textContent?.trim()).toBe('Loading suggestions');
    expect(by('who-panel')?.getAttribute('aria-busy'), 'a listbox with no option yet is busy').toBe('true');
    host.asks.made[0]!.answer(people('Joan Park', 'Ben Jones'));
    await settle(fixture);
    expect(field.getAttribute('aria-busy')).toBeNull();
    expect(by('who-panel')?.querySelector('[data-part="list-busy"]')).toBeNull();
    expect(rows(), 'as the host answered, the typed row last').toEqual(['Use “jo”', 'Joan Park', 'Ben Jones']);
    done();
  });

  it('an answer that comes late, for text no longer in the box, is dropped; the earlier ask was aborted', async () => {
    const { fixture, host, type, rows, done } = await render();
    await type('ma');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    await type('mar');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    const [first, second] = host.asks.made;
    expect(first!.signal.aborted, 'the earlier ask let go').toBe(true);
    second!.answer(people('Mara Lind'));
    await settle(fixture);
    first!.answer(people('Malik Osei', 'Mateo Ruiz'));
    await settle(fixture);
    expect(rows()).toEqual(['Use “mar”', 'Mara Lind']);
    done();
  });

  it('the typed row takes the text as it stands: the list closes and the choice is final; an exact suggestion needs no row', async () => {
    const { fixture, host, by, field, type, rows, done } = await render();
    await type('Kim');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[0]!.answer(people('Kimberly Ash'));
    await settle(fixture);
    expect(rows()[0]).toBe('Use “Kim”');
    key(field, 'ArrowDown');
    await settle(fixture);
    key(field, 'Enter');
    await settle(fixture);
    expect(by('who-panel'), 'the list closed').toBeNull();
    expect(host.who()).toBe('Kim');
    expect(host.committed).toBe(1);
    await type('Kimberly Ash');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[1]!.answer(people('Kimberly Ash'));
    await settle(fixture);
    expect(rows(), 'the text is a suggestion').toEqual(['Kimberly Ash']);
    done();
  });

  it('a host that loads the options itself sets loading: the list says so until its options arrive', async () => {
    const { fixture, host, by, done } = await render();
    const loaded = by('loaded') as HTMLInputElement;
    host.loading.set(true);
    loaded.focus();
    loaded.value = 'x';
    loaded.dispatchEvent(new InputEvent('input', { bubbles: true, data: 'x', inputType: 'insertText' }));
    await settle(fixture);
    expect(by('loaded-panel')?.querySelector('[data-part="list-busy"]')).not.toBeNull();
    host.loadedOptions.set(people('Xia Chen'));
    host.loading.set(false);
    await settle(fixture);
    expect(by('loaded-panel')?.querySelector('[data-part="list-busy"]')).toBeNull();
    expect(by('loaded-panel')?.textContent).toContain('Xia Chen');
    done();
  });

  it('a press on the box, or Arrow Down, asks at once for the text in it, with nothing typed', async () => {
    const { fixture, host, by, field, done } = await render();
    field.click();
    await settle(fixture);
    expect(
      host.asks.made.map((ask) => ask.text),
      'asked at once',
    ).toEqual(['']);
    expect(field.getAttribute('aria-expanded'), 'the list is open, loading').toBe('true');
    host.asks.made[0]!.answer(people('Ada Brook'));
    await settle(fixture);
    expect(by('who-panel')?.textContent).toContain('Ada Brook');
    key(field, 'Escape');
    await settle(fixture);
    key(field, 'ArrowDown');
    await settle(fixture);
    expect(host.asks.made, 'the answer for the same text stands: no second ask').toHaveLength(1);
    done();
  });

  it('a value the program set fires nothing and asks for nothing', async () => {
    const { fixture, host, done } = await render();
    host.who.set('Set by the page');
    await settle(fixture);
    await pause(DELAY_MS * 2);
    await settle(fixture);
    expect([host.asks.made.length, host.queries.length, host.committed, host.typed]).toEqual([0, 0, 0, 0]);
    done();
  });

  it('an ask that fails says so in the list, with Retry, and never looks like an empty list; Retry asks again', async () => {
    const { fixture, host, by, field, type, rows, done } = await render();
    await type('ma');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[0]!.fail();
    await settle(fixture);
    const panel = () => by('who-panel');
    expect(panel()?.querySelector('[data-part="list-failed"]')?.textContent?.trim()).toBe('Could not load options');
    expect(rows()).toEqual(['Use “ma”', 'Retry']);
    expect(field.getAttribute('aria-busy'), 'nothing is out').toBeNull();
    const described = (field.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent?.trim());
    expect(described, 'the text box is described by the failure').toContain('Could not load options');
    panel()!.querySelector<HTMLElement>('[data-part="list-retry"]')!.click();
    await settle(fixture);
    expect(host.asks.made.map((ask) => ask.text)).toEqual(['ma', 'ma']);
    expect(host.who(), 'the text stays').toBe('ma');
    expect(panel()?.querySelector('[data-part="list-failed"]')).toBeNull();
    host.asks.made[1]!.answer(people('Mara Lind'));
    await settle(fixture);
    expect(rows()).toEqual(['Use “ma”', 'Mara Lind']);
    done();
  });

  it('Retry is reached by the arrows and pressed with Enter, as often as the ask fails', async () => {
    const { fixture, host, field, type, done } = await render();
    await type('ma');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    for (let i = 0; i < 2; i++) {
      host.asks.made[i]!.fail();
      await settle(fixture);
      key(field, 'ArrowUp');
      await settle(fixture);
      const at = document.getElementById(field.getAttribute('aria-activedescendant') ?? '');
      expect(at?.getAttribute('data-part'), 'the last row').toBe('list-retry');
      key(field, 'Enter');
      await settle(fixture);
      expect(host.asks.made).toHaveLength(i + 2);
      expect(host.who()).toBe('ma');
    }
    done();
  });

  it('after a failure, opening the list again asks again', async () => {
    const { fixture, host, by, field, done } = await render();
    field.focus();
    field.click();
    await settle(fixture);
    host.asks.made[0]!.fail();
    await settle(fixture);
    key(field, 'Escape');
    await settle(fixture);
    expect(by('who-panel')).toBeNull();
    key(field, 'ArrowDown');
    await settle(fixture);
    expect(host.asks.made).toHaveLength(2);
    done();
  });

  it('another suggest function asks for itself: the answers of the one before never show under it', async () => {
    const { fixture, host, by, field, rows, done } = await render();
    field.focus();
    field.click();
    await settle(fixture);
    host.asks.made[0]!.answer(people('Ada Brook'));
    await settle(fixture);
    key(field, 'Escape');
    const other = new Asks();
    host.suggest.set(other.suggest);
    await settle(fixture);
    field.click();
    await settle(fixture);
    expect(other.made).toHaveLength(1);
    expect(rows()).toEqual([]);
    expect(by('who-panel')?.querySelector('[data-part="list-busy"]')).not.toBeNull();
    done();
  });

  it('a suggest function that changes while the list is open is asked at once, and the ask of the one before is let go', async () => {
    const { fixture, host, field, rows, done } = await render();
    field.focus();
    field.click();
    await settle(fixture);
    const other = new Asks();
    host.suggest.set(other.suggest);
    await settle(fixture);
    expect([host.asks.made[0]!.signal.aborted, other.made.length]).toEqual([true, 1]);
    other.made[0]!.answer(people('Omar Bell'));
    await settle(fixture);
    expect(rows()).toEqual(['Omar Bell']);
    done();
  });

  it('keys an input method composes with are its own: the arrows, Enter and Escape leave the list as it is', async () => {
    const { fixture, host, by, field, type, done } = await render();
    await type('ma');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[0]!.answer(people('Mara Lind', 'Mateo Ruiz'));
    await settle(fixture);
    for (const name of ['ArrowDown', 'Enter', 'Escape']) {
      const event = new KeyboardEvent('keydown', { key: name, isComposing: true, bubbles: true, cancelable: true });
      field.dispatchEvent(event);
      await settle(fixture);
      expect([name, event.defaultPrevented, !!by('who-panel'), field.getAttribute('aria-activedescendant')]).toEqual([
        name,
        false,
        true,
        null,
      ]);
    }
    expect(host.who()).toBe('ma');
    done();
  });

  it('show() opens the list from code, asking for what it needs, and close() closes it', async () => {
    const { fixture, host, by, done } = await render();
    const combobox = fixture.debugElement.children[0]!.componentInstance as NasCombobox;
    combobox.show();
    await settle(fixture);
    expect([combobox.open(), !!by('who-panel'), host.asks.made.length]).toEqual([true, true, 1]);
    combobox.close();
    await settle(fixture);
    expect([combobox.open(), !!by('who-panel')]).toEqual([false, false]);
    done();
  });

  it('while the rows are still those of an earlier text, the arrows and Enter take none of them', async () => {
    const { fixture, host, by, field, type, rows, done } = await render();
    await type('ma');
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[0]!.answer(people('Malik Osei', 'Mara Lind'));
    await settle(fixture);
    await type('mar');
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    field.dispatchEvent(arrow);
    await settle(fixture);
    expect([arrow.defaultPrevented, field.getAttribute('aria-activedescendant')], 'nothing highlighted').toEqual([true, null]);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    field.dispatchEvent(enter);
    await settle(fixture);
    expect([enter.defaultPrevented, host.who(), !!by('who-panel')], "the text is the value, and Enter the form's").toEqual([
      false,
      'mar',
      true,
    ]);
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[1]!.answer(people('Mara Lind'));
    await settle(fixture);
    expect(rows()).toEqual(['Use “mar”', 'Mara Lind']);
    key(field, 'ArrowDown');
    key(field, 'ArrowDown');
    key(field, 'Enter');
    await settle(fixture);
    expect(host.who()).toBe('Mara Lind');
    done();
  });

  it('a host that loads the options itself says the load failed: the list says so with Retry, and tells the host', async () => {
    const fixture = TestBed.createComponent(NasCombobox);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('failed', true);
    let retries = 0;
    (fixture.componentInstance as unknown as { retry: { subscribe(heard: () => void): void } }).retry.subscribe(() => retries++);
    await settle(fixture);
    const field = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    field.focus();
    field.click();
    await settle(fixture);
    const line = document.querySelector('[data-part="list-failed"]')!;
    expect(field.getAttribute('aria-describedby')).toBe(line.id);
    key(field, 'ArrowDown');
    key(field, 'Enter');
    await settle(fixture);
    expect([retries, fixture.componentInstance.value()]).toEqual([1, '']);
    fixture.nativeElement.remove();
  });
});

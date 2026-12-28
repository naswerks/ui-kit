import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideUiKit } from '@naswerks/ui-kit/core';
import type { NasOption, NasSuggest } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from './select';

const DELAY_MS = 40;

interface City {
  readonly id: string;
  readonly name: string;
}
const cities = (...names: string[]): NasOption<City>[] =>
  names.map((name) => ({ value: { id: name.toLowerCase(), name }, label: `${name} City` }));

/** A host's options it answers by hand: every ask waits until the spec answers it. */
class Asks {
  readonly made: { text: string; signal: AbortSignal; answer: (options: NasOption<City>[]) => void; fail: () => void }[] = [];
  readonly suggest: NasSuggest<City> = (text, signal) =>
    new Promise((resolve, reject) =>
      this.made.push({ text, signal, answer: (options) => resolve(options), fail: () => reject(new Error('offline')) }),
    );
  /** The ask that went out last. */
  get last() {
    return this.made[this.made.length - 1]!;
  }
}

@Component({
  imports: [NasSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-select
    label="City"
    testId="city"
    [suggest]="asks.suggest"
    [key]="byId"
    [pickedOptions]="named()"
    [(value)]="picked"
    (committed)="committed = committed + 1"
  />`,
})
class Host {
  readonly asks = new Asks();
  readonly named = signal<NasOption<City>[]>([]);
  readonly picked = signal<City | null>(null);
  readonly byId = (city: City) => city.id;
  committed = 0;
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
 * A select whose options come from a server: asked as the list opens and once the typing pauses, the earlier ask let go, a failure said
 * in the list with Retry; and a pick that keeps its words when no answer holds it.
 */
describe('nas-select with suggest', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideUiKit({ behavior: { suggestDelayMs: DELAY_MS } })] }));

  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const type = async (text: string) => {
      const box = by('city-search') as HTMLInputElement;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await pause(DELAY_MS * 2);
      await settle(fixture);
    };
    const open = async () => {
      by('city')!.click();
      await settle(fixture);
    };
    const rows = () =>
      [...document.querySelectorAll('[data-part="select-list"] [role="option"]')].map((row) =>
        row.querySelector('[data-part="option-label"]')?.textContent?.trim(),
      );
    const answer = async (...names: string[]) => {
      host.asks.last.answer(cities(...names));
      await settle(fixture);
    };
    const host = fixture.componentInstance;
    const shown = () => by('city')!.querySelector('[data-part="select-label"]')?.textContent?.trim();
    return { fixture, host, by, type, open, rows, answer, shown, done: () => fixture.nativeElement.remove() };
  };

  it('asks as the list opens, says it is loading, and shows the answers as given under a search box', async () => {
    const { host, by, open, rows, answer, done } = await render();
    expect(host.asks.made, 'nothing asked while closed').toHaveLength(0);
    await open();
    expect(host.asks.made.map((ask) => ask.text)).toEqual(['']);
    expect(by('city')!.getAttribute('aria-busy')).toBe('true');
    expect(document.querySelector('[data-part="list-busy"]')?.textContent?.trim()).toBe('Loading');
    expect(document.activeElement).toBe(by('city-search'));
    await answer('Lima', 'Oslo');
    expect(rows()).toEqual(['Lima City', 'Oslo City']);
    expect(by('city')!.getAttribute('aria-busy')).toBeNull();
    done();
  });

  it('asks for the text once the typing pauses, lets the earlier ask go, and never narrows an answer itself', async () => {
    const { fixture, host, open, type, rows, answer, done } = await render();
    await open();
    await type('os');
    const [first, second] = host.asks.made;
    expect([first!.signal.aborted, second!.text]).toEqual([true, 'os']);
    await answer('Quito');
    expect(rows(), 'as the host answered').toEqual(['Quito City']);
    first!.answer(cities('Lima'));
    await settle(fixture);
    expect(rows(), 'a late answer is dropped').toEqual(['Quito City']);
    done();
  });

  it('while the rows are still those of an earlier text, Enter picks nothing', async () => {
    const { fixture, host, by, open, answer, done } = await render();
    await open();
    await answer('Lima', 'Oslo');
    const box = by('city-search') as HTMLInputElement;
    box.value = 'os';
    box.dispatchEvent(new Event('input'));
    key(box, 'Enter');
    await settle(fixture);
    expect(host.picked()).toBeNull();
    await pause(DELAY_MS * 2);
    await settle(fixture);
    key(box, 'Enter');
    await settle(fixture);
    expect(host.picked(), 'the ask is out').toBeNull();
    await answer('Oslo');
    key(box, 'Enter');
    await settle(fixture);
    expect(host.picked()?.id).toBe('oslo');
    done();
  });

  it('a pick keeps its words when a later answer leaves it out, and is never called no longer an option', async () => {
    const { fixture, host, by, open, type, answer, shown, done } = await render();
    await open();
    await answer('Lima', 'Oslo');
    by('city-option-oslo')!.click();
    await settle(fixture);
    expect([shown(), host.committed]).toEqual(['Oslo City', 1]);
    await open();
    await type('li');
    await answer('Lima');
    expect(shown()).toBe('Oslo City');
    expect(by('city')!.querySelector('[data-part="select-stale"]')).toBeNull();
    done();
  });

  it('a stored value shows its words from pickedOptions, and its key with none', async () => {
    const { fixture, host, by, shown, done } = await render();
    host.picked.set({ id: 'oslo', name: 'Oslo' });
    await settle(fixture);
    expect(shown()).toBe('oslo');
    host.named.set(cities('Oslo'));
    await settle(fixture);
    expect(shown()).toBe('Oslo City');
    expect(by('city')!.getAttribute('aria-label')).toBe('City: Oslo City');
    expect(by('city')!.querySelector('[data-part="select-stale"]')).toBeNull();
    done();
  });

  it('an ask that fails says so with Retry, the search box described by it; Enter on Retry asks again', async () => {
    const { fixture, host, by, open, rows, answer, done } = await render();
    await open();
    host.asks.last.fail();
    await settle(fixture);
    const line = document.querySelector('[data-part="list-failed"]')!;
    expect(line.textContent?.trim()).toBe('Could not load options');
    expect(document.querySelector('[data-part="list-empty"]'), 'never an empty list').toBeNull();
    const box = by('city-search')!;
    expect(box.getAttribute('aria-describedby')).toBe(line.id);
    expect(rows()).toEqual(['Retry']);
    key(box, 'Enter');
    await settle(fixture);
    expect(host.asks.made).toHaveLength(2);
    expect(host.picked()).toBeNull();
    await answer('Lima');
    expect(rows()).toEqual(['Lima City']);
    expect(box.getAttribute('aria-describedby')).toBeNull();
    done();
  });

  it('closing the list lets the ask go, and the next opening asks again', async () => {
    const { fixture, host, by, open, done } = await render();
    await open();
    key(by('city-search')!, 'Escape');
    await settle(fixture);
    expect(host.asks.last.signal.aborted).toBe(true);
    expect(by('city')!.getAttribute('aria-busy')).toBeNull();
    await open();
    expect(host.asks.made).toHaveLength(2);
    done();
  });

  it('the value door takes an option the host answered', async () => {
    const { fixture, host, open, answer, done } = await render();
    await open();
    await answer('Lima', 'Oslo');
    const select = fixture.debugElement.children[0]!.componentInstance as NasSelect<City>;
    expect(select.choiceWords).toEqual(['Lima City', 'Oslo City']);
    expect(select.writeValueText('Lima City')).toBe(true);
    expect(host.picked()?.id).toBe('lima');
    done();
  });

  it('an arrow pressed while the rows are still those of an earlier text moves through none of them', async () => {
    const { fixture, host, by, open, type, answer, done } = await render();
    await open();
    await answer('Lima', 'Oslo', 'Quito');
    await type('o');
    const box = by('city-search')!;
    const at = box.getAttribute('aria-activedescendant');
    key(box, 'ArrowDown');
    key(box, 'ArrowDown');
    await settle(fixture);
    expect(box.getAttribute('aria-activedescendant')).toBe(at);
    await answer('Oslo', 'Quito');
    key(box, 'ArrowDown');
    key(box, 'Enter');
    await settle(fixture);
    expect(host.picked()?.id, 'the one arrow since the answer came').toBe('quito');
    done();
  });
});

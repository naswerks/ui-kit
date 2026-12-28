import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideUiKit } from '@naswerks/ui-kit/core';
import type { NasOption, NasSuggest } from '@naswerks/ui-kit/forms/common';
import { NasMultiSelect } from './multi-select';

const DELAY_MS = 40;
const PEOPLE: NasOption<string>[] = ['Ana', 'Ben', 'Bea', 'Cleo'].map((name) => ({ value: name.toLowerCase(), label: `${name} Reyes` }));

@Component({
  imports: [NasMultiSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-multi-select
    label="People"
    testId="people"
    selectAll
    [suggest]="suggest()"
    [pickedOptions]="named"
    [(value)]="picked"
    (committed)="committed = committed + 1"
  />`,
})
class Host {
  readonly named: NasOption<string>[] = [
    { value: 'zoe', label: 'Zoe Reyes' },
    { value: 'owner', label: 'The owner', disabled: true, disabledReason: 'always notified' },
  ];
  readonly picked = signal<readonly string[]>(['zoe', 'owner']);
  readonly asked: string[] = [];
  /** A server that answers at once, two people at most. */
  readonly suggest = signal<NasSuggest>((text) => {
    this.asked.push(text);
    return PEOPLE.filter((person) => person.label.toLowerCase().includes(text)).slice(0, 2);
  });
  committed = 0;
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

/**
 * A multi-select whose options come from a server: every pick keeps its chip and its words whichever text was searched last, and can be
 * cleared from the list even when no answer holds it.
 */
describe('nas-multi-select with suggest', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideUiKit({ behavior: { suggestDelayMs: DELAY_MS } })] }));

  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const type = async (text: string) => {
      const box = by('people-search') as HTMLInputElement;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      await new Promise((done) => setTimeout(done, DELAY_MS * 2));
      await settle(fixture);
    };
    const press = async (id: string) => {
      by(id)!.click();
      await settle(fixture);
    };
    const chips = () => [...by('people')!.querySelectorAll('.badge')].map((chip) => chip.textContent?.trim());
    const rows = () =>
      [...document.querySelectorAll('[data-part="multi-select-list"] [role="option"]')].map(
        (row) =>
          `${row.getAttribute('aria-selected') === 'true' ? '+' : '-'}${row.querySelector('[data-part="option-label"]')?.textContent?.trim()}`,
      );
    return { fixture, host: fixture.componentInstance, by, type, press, chips, rows, done: () => fixture.nativeElement.remove() };
  };

  it('the stored picks show their words, and stand first in the list, over the answers', async () => {
    const { host, by, press, chips, rows, done } = await render();
    expect(chips()).toEqual(['Zoe Reyes', 'The owner']);
    expect(by('people')!.querySelector('[data-part="multi-select-stale"]')).toBeNull();
    await press('people');
    expect(host.asked).toEqual(['']);
    expect(rows()).toEqual(['-Select all', '+Zoe Reyes', '+The owner', '-Ana Reyes', '-Ben Reyes']);
    done();
  });

  it('a tick keeps every pick the answers leave out, in the order they were made', async () => {
    const { host, press, type, chips, rows, done } = await render();
    await press('people');
    await type('be');
    expect(rows(), 'the words typed narrow the picks too').toEqual(['-Select all', '-Ben Reyes', '-Bea Reyes']);
    await press('people-option-ben');
    await type('an');
    await press('people-option-ana');
    expect(host.picked()).toEqual(['zoe', 'owner', 'ben', 'ana']);
    expect(chips()).toEqual(['Zoe Reyes', 'The owner', 'Ben Reyes', 'Ana Reyes']);
    expect(host.committed).toBe(2);
    done();
  });

  it('a pick no answer holds is cleared from its row; a locked one stays', async () => {
    const { host, press, rows, done } = await render();
    await press('people');
    await press('people-option-zoe');
    await press('people-option-owner');
    expect(host.picked()).toEqual(['owner']);
    expect(rows()).toEqual(['-Select all', '+The owner', '-Ana Reyes', '-Ben Reyes']);
    done();
  });

  it('select all ticks the answers shown and keeps the rest', async () => {
    const { host, press, type, done } = await render();
    await press('people');
    await type('be');
    await press('people-all');
    expect(host.picked()).toEqual(['zoe', 'owner', 'ben', 'bea']);
    await press('people-all');
    expect(host.picked()).toEqual(['zoe', 'owner']);
    done();
  });

  it('an ask that fails says so with Retry, which ticks nothing', async () => {
    const { fixture, host, by, press, rows, done } = await render();
    const answers = host.suggest();
    host.suggest.set(() => Promise.reject(new Error('offline')));
    await press('people');
    expect(document.querySelector('[data-part="list-failed"]')).not.toBeNull();
    expect(rows().at(-1)).toBe('-Retry');
    await press('people-retry');
    expect(rows().at(-1), 'it failed again').toBe('-Retry');
    host.suggest.set(answers);
    await settle(fixture);
    expect(by('people-retry'), 'another function is asked at once').toBeNull();
    expect(rows()).toContain('-Ana Reyes');
    expect([host.picked(), host.committed]).toEqual([['zoe', 'owner'], 0]);
    done();
  });
});

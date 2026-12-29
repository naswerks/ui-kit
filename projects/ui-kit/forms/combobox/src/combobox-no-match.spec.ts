import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideUiKit } from '@naswerks/ui-kit/core';
import type { NasOption, NasSuggest } from '@naswerks/ui-kit/forms/common';
import { NasCombobox } from './combobox';

const DELAY_MS = 40;
const named = (...names: string[]): NasOption<string>[] => names.map((name) => ({ value: name, label: name }));

/** A host's suggestions it answers by hand: every ask waits until the spec answers it. */
class Asks {
  readonly made: { text: string; answer: (options: NasOption<string>[]) => void; fail: () => void }[] = [];
  readonly suggest: NasSuggest = (text) =>
    new Promise((resolve, reject) => this.made.push({ text, answer: resolve, fail: () => reject(new Error('offline')) }));
}

/** Three boxes with a message for no match: one over its own options, one that asks its host, one whose host loads the options. */
@Component({
  imports: [NasCombobox],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-combobox label="City" testId="city" [options]="cities" [noMatchText]="words()" [typed]="typed()" />
    <nas-combobox label="Person" testId="who" [suggest]="asks.suggest" noMatchText="No person matches" />
    <nas-combobox
      label="Team"
      testId="team"
      match="given"
      noMatchText="No team matches"
      [options]="teams()"
      [loading]="loading()"
      (query)="queries.push($event)"
    />
  `,
})
class NoMatch {
  readonly cities = named('Lisbon', 'Porto', 'Dublin');
  readonly words = signal<string | null>('No city matches');
  readonly typed = signal(false);
  readonly asks = new Asks();
  readonly teams = signal<NasOption<string>[]>([]);
  readonly loading = signal(false);
  readonly queries: string[] = [];
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/**
 * THE COMBOBOX'S MESSAGE FOR NO MATCH: with `noMatchText` the open list says that a text matches no suggestion, in a line that is no
 * option and that the text box is described by. It waits for the typing to pause and for the options for the text, never shows for an
 * empty box, while options load or after they failed, and without `noMatchText` a text with no match opens no list.
 */
describe('nas-combobox — a message when nothing matches', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideUiKit({ behavior: { suggestDelayMs: DELAY_MS } })] }));

  const render = async () => {
    const fixture = TestBed.createComponent(NoMatch);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const box = (id: string) => by(id) as HTMLInputElement;
    /** A keystroke, drawn at once: the typing's pause has only begun. */
    const press = (id: string, text: string) => {
      box(id).focus();
      box(id).value = text;
      box(id).dispatchEvent(new InputEvent('input', { bubbles: true, data: text.slice(-1), inputType: 'insertText' }));
      fixture.detectChanges();
    };
    /** Types a text and waits until the typing has paused. */
    const type = async (id: string, text: string) => {
      press(id, text);
      await pause(DELAY_MS * 2);
      await settle(fixture);
    };
    const line = (id: string) => by(`${id}-panel`)?.querySelector<HTMLElement>('[data-part="list-empty"]') ?? null;
    const rows = (id: string) =>
      [...(by(`${id}-panel`)?.querySelectorAll('[role="option"]') ?? [])].map((row) =>
        row.querySelector('[data-part="option-label"]')?.textContent?.trim(),
      );
    return { fixture, host: fixture.componentInstance, by, box, press, type, line, rows, done: () => fixture.nativeElement.remove() };
  };

  it('a text that matches no option opens the list on the message, once the typing pauses: no option, and what the box is described by', async () => {
    const { by, box, press, type, line, rows, done } = await render();
    press('city', 'zz');
    expect(by('city-panel'), 'no list while the keys still come').toBeNull();
    await type('city', 'zzz');
    expect(line('city')?.textContent?.trim()).toBe('No city matches');
    expect(rows('city'), 'the message is never an option').toEqual([]);
    expect(box('city').getAttribute('aria-expanded')).toBe('true');
    expect(line('city')!.getAttribute('aria-hidden'), 'the listbox holds options alone').toBe('true');
    expect(by('city-panel')!.getAttribute('role')).toBe('listbox');
    expect(box('city').getAttribute('aria-describedby')?.split(' ')).toContain(line('city')!.id);
    done();
  });

  it('the message goes as soon as the text matches again, and an empty box never shows it', async () => {
    const { fixture, by, box, type, line, rows, done } = await render();
    await type('city', 'zzz');
    expect(line('city')).not.toBeNull();
    await type('city', 'Por');
    expect(line('city')).toBeNull();
    expect(rows('city')).toEqual(['Porto']);
    expect(box('city').hasAttribute('aria-describedby')).toBe(false);
    await type('city', 'zzz');
    await type('city', '');
    expect(line('city'), 'nothing is typed, so nothing fails to match').toBeNull();
    expect(rows('city')).toEqual(['Lisbon', 'Porto', 'Dublin']);
    box('team').focus();
    box('team').click();
    await settle(fixture);
    expect(by('team-panel'), 'an empty box with no options opens no list').toBeNull();
    done();
  });

  it('without a message a text with no match opens no list; with a row for the typed text, the message stands under it', async () => {
    const { fixture, host, by, type, line, rows, done } = await render();
    host.words.set(null);
    await settle(fixture);
    await type('city', 'zzz');
    expect(by('city-panel')).toBeNull();
    host.words.set('No city matches');
    host.typed.set(true);
    await settle(fixture);
    await type('city', 'zzzz');
    expect(rows('city')).toEqual(['Use “zzzz”']);
    expect(line('city')?.textContent?.trim()).toBe('No city matches');
    done();
  });

  it('under suggest it waits for the answer to the text: loading first, the message for an answer of none, never after a failure', async () => {
    const { fixture, host, by, box, press, type, line, done } = await render();
    await type('who', 'zz');
    expect(by('who-panel')!.querySelector('[data-part="list-busy"]'), 'the ask is out').not.toBeNull();
    expect(line('who')).toBeNull();
    host.asks.made[0]!.answer([]);
    await settle(fixture);
    expect(line('who')?.textContent?.trim()).toBe('No person matches');

    expect(box('who').getAttribute('aria-describedby')?.split(' ')).toContain(line('who')!.id);

    press('who', 'zzy');
    expect(box('who').hasAttribute('aria-describedby'), 'the answer in hand is for another text: the message is not said of it').toBe(
      false,
    );
    await pause(DELAY_MS * 2);
    await settle(fixture);
    expect(line('who'), 'and the ask for this text is out').toBeNull();
    host.asks.made[1]!.fail();
    await settle(fixture);
    expect(by('who-panel')!.querySelector('[data-part="list-failed"]')).not.toBeNull();
    expect(line('who'), 'a failed load is not an empty answer').toBeNull();
    done();
  });

  it('a host that loads the options itself: the message waits while it loads, and shows when it has none for the text', async () => {
    const { fixture, host, by, type, line, done } = await render();
    host.loading.set(true);
    await type('team', 'zz');
    expect(host.queries).toEqual(['zz']);
    expect(by('team-panel')!.querySelector('[data-part="list-busy"]')).not.toBeNull();
    expect(line('team')).toBeNull();
    host.loading.set(false);
    await settle(fixture);
    expect(line('team')?.textContent?.trim()).toBe('No team matches');
    host.teams.set(named('Zebra'));
    await settle(fixture);
    expect(line('team')).toBeNull();
    done();
  });
  it('a list with nothing to show yet is still wanted: with no row for the typed text, the first answer opens it', async () => {
    const { fixture, host, by, box, type, rows, done } = await render();
    await type('who', 'jo');
    expect(by('who-panel')!.querySelector('[data-part="list-busy"]'), 'the list opens on the ask').not.toBeNull();
    host.asks.made[0]!.answer(named('Joan Park'));
    await settle(fixture);
    expect(rows('who')).toEqual(['Joan Park']);
    expect(box('who').getAttribute('aria-expanded')).toBe('true');
    done();
  });

  it('Escape or leaving the box lets the list go, also while it has nothing to show: a later answer opens none', async () => {
    const { fixture, host, by, box, press, done } = await render();
    press('who', 'jo');
    box('who').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[0]!.answer(named('Joan Park'));
    await settle(fixture);
    expect(by('who-panel'), 'after Escape').toBeNull();

    press('who', 'joa');
    box('who').blur();
    await pause(DELAY_MS * 2);
    await settle(fixture);
    host.asks.made[1]?.answer(named('Joan Park'));
    await settle(fixture);
    expect(by('who-panel'), 'after leaving').toBeNull();
    done();
  });
});

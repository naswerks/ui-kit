import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasMultiSelect } from './multi-select';

const MANY: NasOption<string>[] = [
  ...Array.from({ length: 11 }, (_, i) => ({ value: `team-${i + 1}`, label: `Team ${i + 1}` })),
  { value: 'held', label: 'Held team', disabled: true, disabledReason: 'through a group' },
];
const FEW: NasOption<string>[] = MANY.slice(0, 4);

@Component({
  imports: [NasMultiSelect],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-multi-select label="Teams" [options]="many" testId="many" selectAll [(value)]="picked" (committed)="committed = committed + 1" />
    <nas-multi-select label="Teams" [options]="few" testId="few" />
    <nas-multi-select label="Teams" [options]="few" testId="forced" [search]="true" [(value)]="searched" />
    <nas-multi-select label="Teams" [options]="few" testId="summary" [summaryAfter]="2" [(value)]="summed" />
  `,
})
class Grown {
  readonly many = MANY;
  readonly few = FEW;
  readonly picked = signal<readonly string[]>(['held']);
  readonly searched = signal<readonly string[]>([]);
  readonly summed = signal<readonly string[]>(['team-1', 'team-2']);
  committed = 0;
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const key = (target: EventTarget, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

/**
 * THE MULTI-SELECT, GROWN: a search box past ten options that narrows the list while focus stays in it and hands the arrows and
 * Enter on; a first row that ticks every option the list shows or clears them, a locked choice staying as it is; and a count on the
 * trigger in place of its chips past a number of picks.
 */
describe('nas-multi-select — search, select all, the count', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Grown);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const rows = (id: string) => [...(by(`${id}-panel`)?.querySelectorAll<HTMLElement>('nas-option-row') ?? [])];
    return { fixture, host: fixture.componentInstance, by, rows, done: () => fixture.nativeElement.remove() };
  };

  it('past ten options the list opens with a search box, focused, that narrows the rows', async () => {
    const { fixture, by, rows, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const search = by('many-search') as HTMLInputElement;
    expect(search, 'the box past ten options').not.toBeNull();
    expect(document.activeElement).toBe(search);
    search.value = 'team 1';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    // The select-all row, then "Team 1", "Team 10" and "Team 11".
    expect(rows('many').map((r) => r.textContent?.trim())).toEqual(['Select all', 'Team 1', 'Team 10', 'Team 11']);
    done();
  });

  it('a search that leaves no option says so in a line that is no child of the listbox: the search box and the trigger are described by it', async () => {
    const { fixture, by, rows, done } = await render();
    by('forced')!.click();
    await settle(fixture);
    const box = by('forced-search') as HTMLInputElement;
    const line = () => by('forced-panel')!.querySelector<HTMLElement>('[data-part="list-empty"]');
    expect(line(), 'options to choose: no line').toBeNull();
    box.value = 'no such team';
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(line()?.textContent?.trim()).toBe('No options');
    expect(line()!.getAttribute('aria-hidden'), 'the listbox holds options alone').toBe('true');
    expect(rows('forced')).toHaveLength(0);
    expect(box.getAttribute('aria-describedby')?.split(' ')).toContain(line()!.id);
    expect(by('forced')!.getAttribute('aria-describedby')?.split(' ')).toContain(line()!.id);
    box.value = 'team 2';
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(line()).toBeNull();
    expect([box.hasAttribute('aria-describedby'), by('forced')!.hasAttribute('aria-describedby')]).toEqual([false, false]);
    done();
  });

  it('ten options or fewer, no box; `search` forces it', async () => {
    const { fixture, by, done } = await render();
    by('few')!.click();
    await settle(fixture);
    expect(by('few-search')).toBeNull();
    key(by('few')!, 'Escape');
    by('forced')!.click();
    await settle(fixture);
    expect(by('forced-search')).not.toBeNull();
    done();
  });

  it('the box hands the arrows on and Enter ticks the row the keyboard is on, the list staying open; Escape closes to the trigger', async () => {
    const { fixture, host, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const search = by('many-search') as HTMLInputElement;
    search.value = 'team 2';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    key(search, 'Home');
    await settle(fixture);
    expect(search.getAttribute('aria-activedescendant'), 'the select-all row first').toBe(by('many-all')!.getAttribute('id'));
    key(search, 'ArrowDown');
    await settle(fixture);
    expect(search.getAttribute('aria-activedescendant'), 'then Team 2').toBe(by('many-option-team-2')!.getAttribute('id'));
    key(search, 'Enter');
    await settle(fixture);
    expect(host.picked()).toEqual(['team-2', 'held']);
    expect(by('many-panel'), 'still open').not.toBeNull();
    key(search, 'Escape');
    await settle(fixture);
    expect(by('many-panel')).toBeNull();
    expect(document.activeElement).toBe(by('many'));
    done();
  });

  it('select all ticks every option the list shows, then clears them; a locked choice stays picked throughout', async () => {
    const { fixture, host, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const all = by('many-all')!;
    const box = () => all.querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect([box().checked, box().indeterminate], 'only the locked one is picked: nothing tickable is').toEqual([false, false]);
    all.click();
    await settle(fixture);
    expect(host.picked()).toEqual([...MANY.slice(0, 11).map((o) => o.value), 'held']);
    expect(all.getAttribute('aria-selected')).toBe('true');
    expect(box().checked).toBe(true);
    all.click();
    await settle(fixture);
    expect(host.picked(), 'cleared, the locked one held').toEqual(['held']);
    by('many-option-team-3')!.click();
    await settle(fixture);
    expect([box().checked, box().indeterminate], 'some: partly ticked, the property itself').toEqual([false, true]);
    expect(host.committed, 'each a person change').toBe(3);
    done();
  });

  it('with words in the box, select all ticks the matches only', async () => {
    const { fixture, host, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const search = by('many-search') as HTMLInputElement;
    search.value = 'team 1';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    by('many-all')!.click();
    await settle(fixture);
    expect(host.picked()).toEqual(['team-1', 'team-10', 'team-11', 'held']);
    done();
  });

  it('past `summaryAfter` picks the trigger shows the count, and its name still names each pick', async () => {
    const { fixture, host, by, done } = await render();
    const trigger = by('summary')!;
    expect(trigger.querySelector('[data-part="multi-select-summary"]'), 'two picks: the chips').toBeNull();
    host.summed.set(['team-1', 'team-2', 'team-3']);
    await settle(fixture);
    expect(trigger.querySelector('[data-part="multi-select-summary"]')?.textContent?.trim()).toBe('3 selected');
    expect(trigger.querySelectorAll('.badge').length, 'the count alone').toBe(1);
    expect(trigger.getAttribute('aria-label')).toBe('Teams: Team 1, Team 2, Team 3');
    done();
  });

  it('a value the program set fires nothing', async () => {
    const { fixture, host, done } = await render();
    const multi = fixture.debugElement.children[0].componentInstance as NasMultiSelect;
    const told: string[] = [];
    multi.committed.subscribe(() => told.push('committed'));
    multi.typing.subscribe(() => told.push('typing'));
    multi.value.subscribe(() => told.push('value'));
    host.picked.set(['team-1', 'team-2', 'held']);
    await settle(fixture);
    expect(told).toEqual([]);
    done();
  });

  it('a pick the search hid is heard as picked when its row comes back, and a press clears it', async () => {
    const { fixture, host, by, done } = await render();
    by('forced')!.click();
    await settle(fixture);
    by('forced-option-team-2')!.click();
    await settle(fixture);
    expect(host.searched()).toEqual(['team-2']);
    const search = by('forced-search') as HTMLInputElement;
    const words = async (text: string) => {
      search.value = text;
      search.dispatchEvent(new Event('input'));
      await settle(fixture);
    };
    await words('team 1');
    await words('');
    expect(by('forced-option-team-2')!.getAttribute('aria-selected')).toBe('true');
    by('forced-option-team-2')!.click();
    await settle(fixture);
    expect(host.searched()).toEqual([]);
    done();
  });

  it("Enter that ends an input method composition is the text box's own: it ticks nothing", async () => {
    const { fixture, host, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    by('many-search')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(host.picked()).toEqual(['held']);
    done();
  });

  it('with none of its options here yet, or while they load, no value is called no longer an option', async () => {
    const fixture = TestBed.createComponent(NasMultiSelect);
    fixture.componentRef.setInput('value', ['team-1', 'gone']);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const chips = () => [...el.querySelectorAll('.badge')].map((chip) => chip.textContent?.trim());
    const stale = () => el.querySelectorAll('[data-part="multi-select-stale"]').length;
    expect([chips(), stale()], 'no options yet').toEqual([['team-1', 'gone'], 0]);
    fixture.componentRef.setInput('options', FEW);
    fixture.componentRef.setInput('loading', true);
    await settle(fixture);
    expect([chips(), stale()], 'still loading').toEqual([['gone', 'Team 1'], 0]);
    fixture.componentRef.setInput('loading', false);
    await settle(fixture);
    expect([chips(), stale()], 'all here').toEqual([['gone', 'Team 1'], 1]);
  });

  it('keys that follow the typing before the page has drawn act on the rows for the text in the box', async () => {
    const { fixture, host, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const search = by('many-search') as HTMLInputElement;
    for (const [text, wanted] of [
      ['team 3', ['team-3', 'held']],
      ['team 7', ['team-3', 'team-7', 'held']],
    ] as const) {
      search.value = text;
      search.dispatchEvent(new Event('input'));
      // The select-all row, then the one match.
      for (const name of ['Home', 'ArrowDown', 'Enter']) key(search, name);
      await settle(fixture);
      expect(host.picked(), text).toEqual(wanted);
    }
    done();
  });

  it('Enter on the trigger opens the list again right after Escape, before the page has drawn', async () => {
    const { fixture, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    key(by('many-search')!, 'Escape');
    expect(document.activeElement).toBe(by('many'));
    key(by('many')!, 'Enter');
    await settle(fixture);
    expect([by('many')!.getAttribute('aria-expanded'), !!by('many-search')]).toEqual(['true', true]);
    done();
  });

  it('options the page loads itself: a load that failed says so with Retry, and calls no value no longer an option', async () => {
    const fixture = TestBed.createComponent(NasMultiSelect);
    document.body.appendChild(fixture.nativeElement);
    for (const [name, value] of Object.entries({ options: [{ value: 'all', label: 'All' }], value: ['team-9'], failed: true }))
      fixture.componentRef.setInput(name, value);
    let retries = 0;
    (fixture.componentInstance as unknown as { retry: { subscribe(heard: () => void): void } }).retry.subscribe(() => retries++);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[data-part="multi-select-stale"]')).toBeNull();
    (el.querySelector('[data-part="multi-select-trigger"]') as HTMLButtonElement).click();
    await settle(fixture);
    const labels = [...document.querySelectorAll('[data-part="multi-select-list"] [role="option"]')].map((row) => row.textContent?.trim());
    expect(labels, 'the value kept, what is here, then Retry').toEqual(['team-9', 'All', 'Retry']);
    document.querySelector<HTMLElement>('[data-part="list-retry"]')!.click();
    await settle(fixture);
    expect([retries, fixture.componentInstance.value()]).toEqual([1, ['team-9']]);
    el.remove();
  });
});

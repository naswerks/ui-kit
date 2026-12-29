import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { fakeScreen, NAS_PHONE } from '@naswerks/ui-kit/testing';
import { NasSelect } from './select';

const MANY: NasOption<string>[] = Array.from({ length: 12 }, (_, i) => ({ value: `region-${i + 1}`, label: `Region ${i + 1}` }));
const FEW: NasOption<string>[] = MANY.slice(0, 3);

@Component({
  imports: [NasSelect],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-select label="Region" [options]="many" testId="many" [(value)]="picked" (committed)="committed = committed + 1" />
    <nas-select label="Region" [options]="few" testId="few" [search]="true" />
    <nas-select label="Region" [options]="few" testId="stale" [(value)]="stored" staleLabel="Region 9 (retired)" />
    <nas-select label="Region" [options]="few" testId="clear" clearable [(value)]="cleared" (committed)="clears = clears + 1" />
  `,
})
class Grown {
  readonly many = MANY;
  readonly few = FEW;
  readonly picked = signal<string | null>(null);
  readonly stored = signal<string | null>('region-9');
  readonly cleared = signal<string | null>('region-2');
  committed = 0;
  clears = 0;
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

/**
 * THE SELECT, GROWN: a search box at the list's top past ten options (or on demand) that filters the list while focus stays in it
 * and hands the arrows and Enter to the list; a stored value no longer offered, shown with its mark and a Fix that opens the list;
 * a clear button that clears as a person's change.
 */
describe('nas-select — search, stale value, clear', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Grown);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    return { fixture, el, by, done: () => fixture.nativeElement.remove() };
  };
  const rows = () => Array.from(document.querySelectorAll('[role="option"]')).map((row) => row.textContent?.trim());
  const key = (target: EventTarget, name: string) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

  it('past ten options the list opens with its search box focused; typing filters it; the arrows and Enter pick from the box', async () => {
    const { fixture, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const box = by('many-search') as HTMLInputElement;
    expect(box).not.toBeNull();
    expect(document.activeElement).toBe(box);
    expect(box.getAttribute('aria-controls')).toBe(by('many-panel')!.id);
    expect(rows()).toHaveLength(12);
    box.value = 'region 1';
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(rows()).toEqual(['Region 1', 'Region 10', 'Region 11', 'Region 12']);
    key(box, 'ArrowDown');
    await settle(fixture);
    key(box, 'ArrowDown');
    await settle(fixture);
    expect(box.getAttribute('aria-activedescendant')).not.toBeNull();
    key(box, 'Enter');
    await settle(fixture);
    expect(fixture.componentInstance.picked()).toMatch(/^region-1/);
    expect(fixture.componentInstance.committed).toBe(1);
    expect(by('many')!.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(by('many'));
    done();
  });

  it('the arrows typed in the search box move through the list, row by row', async () => {
    const { fixture, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const box = by('many-search') as HTMLInputElement;
    const at = () => box.getAttribute('aria-activedescendant');
    const first = at();
    key(box, 'ArrowDown');
    await settle(fixture);
    expect(at(), 'one row down').toBe(by('many-option-region-2')!.id);
    key(box, 'End');
    await settle(fixture);
    expect(at(), 'the last row').toBe(by('many-option-region-12')!.id);
    key(box, 'Home');
    await settle(fixture);
    expect(at(), 'back to the first').toBe(first);
    done();
  });

  it('a short list opens with no search box unless asked; Escape in the box closes the list, focus on the trigger', async () => {
    const { fixture, by, done } = await render();
    by('stale')!.click();
    await settle(fixture);
    expect(by('stale-search')).toBeNull();
    key(by('stale')!, 'Escape');
    await settle(fixture);
    by('few')!.click();
    await settle(fixture);
    const box = by('few-search')!;
    expect(box).not.toBeNull();
    key(box, 'Escape');
    await settle(fixture);
    expect(by('few')!.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(by('few'));
    done();
  });

  it('a stored value no longer offered shows with its mark and says so; Fix opens the list, which does not hold it', async () => {
    const { fixture, by, done } = await render();
    const trigger = by('stale')!;
    expect(trigger.querySelector('[data-part="select-stale"]')?.textContent).toContain('Region 9 (retired)');
    expect(trigger.querySelector('nas-glyph[data-glyph="warning"]')).not.toBeNull();
    expect(trigger.getAttribute('aria-label')).toBe('Region: Region 9 (retired) (No longer available)');
    by('stale-fix')!.click();
    await settle(fixture);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(rows()).toEqual(['Region 1', 'Region 2', 'Region 3']);
    expect(fixture.componentInstance.stored()).toBe('region-9');
    done();
  });

  it('the clear button clears as a person does: one committed change, focus on the trigger; no button with nothing picked', async () => {
    const { fixture, by, done } = await render();
    by('clear-clear')!.click();
    await settle(fixture);
    expect(fixture.componentInstance.cleared()).toBeNull();
    expect(fixture.componentInstance.clears).toBe(1);
    expect(document.activeElement).toBe(by('clear'));
    expect(by('clear-clear')).toBeNull();
    done();
  });

  it("Enter that ends an input method composition is the text box's own: it picks nothing", async () => {
    const { fixture, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const box = by('many-search')!;
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(fixture.componentInstance.picked()).toBeNull();
    expect(by('many')!.getAttribute('aria-expanded'), 'the list stays open').toBe('true');
    done();
  });

  it("a stored value no longer offered shows in a field frame's plain text too, and a read-only select offers no Fix", async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    fixture.componentRef.setInput('options', FEW);
    fixture.componentRef.setInput('value', 'region-9');
    fixture.componentRef.setInput('readonly', true);
    await settle(fixture);
    expect(fixture.componentInstance.fieldStatus().displayText).toBe('region-9');
    expect(fixture.nativeElement.querySelector('[data-part="select-stale"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-part="select-fix"]')).toBeNull();
  });

  it('a value is no longer an option only once the options are here: with none yet, or while they load, it is plain text', async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    fixture.componentRef.setInput('label', 'Region');
    fixture.componentRef.setInput('value', 'region-9');
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const stale = () => !!el.querySelector('[data-part="select-stale"]');
    const words = () => el.querySelector('[data-part="select-label"]')?.textContent?.trim();
    expect([stale(), words()], 'no options yet').toEqual([false, 'region-9']);
    expect(el.querySelector('[data-part="select-trigger"]')?.getAttribute('aria-label')).toBe('Region: region-9');
    fixture.componentRef.setInput('options', FEW);
    fixture.componentRef.setInput('loading', true);
    await settle(fixture);
    expect([stale(), words()], 'still loading').toEqual([false, 'region-9']);
    fixture.componentRef.setInput('loading', false);
    await settle(fixture);
    expect([stale(), words()], 'all here, and it is not among them').toEqual([true, 'region-9']);
  });

  it('while the options load the trigger is busy and the open list says so, in place of nothing to choose', async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    fixture.componentRef.setInput('loading', true);
    await settle(fixture);
    const trigger = fixture.nativeElement.querySelector('[data-part="select-trigger"]') as HTMLButtonElement;
    expect(trigger.getAttribute('aria-busy')).toBe('true');
    trigger.click();
    await settle(fixture);
    const list = document.querySelector('[data-part="select-list"]')!;
    expect(list.querySelector('[data-part="list-busy"]')?.textContent?.trim()).toBe('Loading');
    expect(list.querySelector('[data-part="list-empty"]')).toBeNull();
  });

  it('a search that leaves no option says so in a line that is no child of the listbox: the search box and the trigger are described by it', async () => {
    const { fixture, by, done } = await render();
    by('many')!.click();
    await settle(fixture);
    const box = by('many-search') as HTMLInputElement;
    const line = () => by('many-panel')!.querySelector<HTMLElement>('[data-part="list-empty"]');
    expect(line(), 'options to choose: no line').toBeNull();
    expect(box.hasAttribute('aria-describedby')).toBe(false);
    box.value = 'no such region';
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(line()?.textContent?.trim()).toBe('No options');
    expect(line()!.getAttribute('aria-hidden'), 'the listbox holds options alone').toBe('true');
    expect(by('many-panel')!.querySelectorAll('[role="option"]')).toHaveLength(0);
    expect(box.getAttribute('aria-describedby')?.split(' ')).toContain(line()!.id);
    expect(by('many')!.getAttribute('aria-describedby')?.split(' ')).toContain(line()!.id);
    box.value = 'region 3';
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(line()).toBeNull();
    expect([box.hasAttribute('aria-describedby'), by('many')!.hasAttribute('aria-describedby')]).toEqual([false, false]);
    done();
  });

  it('a select with no options opens on the line that says so, which its trigger is described by until it closes', async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('label', 'Region');
    await settle(fixture);
    const trigger = fixture.nativeElement.querySelector('[data-part="select-trigger"]') as HTMLButtonElement;
    expect(trigger.hasAttribute('aria-describedby'), 'closed').toBe(false);
    trigger.click();
    await settle(fixture);
    const line = document.querySelector<HTMLElement>('[data-part="select-list"] [data-part="list-empty"]')!;
    expect([line.textContent?.trim(), line.getAttribute('aria-hidden')]).toEqual(['No options', 'true']);
    expect(trigger.getAttribute('aria-describedby')).toBe(line.id);
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(trigger.hasAttribute('aria-describedby'), 'closed again').toBe(false);
    fixture.nativeElement.remove();
  });

  it('on a touch screen the list opens with focus on the trigger: the search box is there, and the keyboard is not raised', async () => {
    const screen = fakeScreen(NAS_PHONE);
    try {
      const { fixture, by, done } = await render();
      by('many')!.focus();
      by('many')!.click();
      await settle(fixture);
      expect(by('many-search')).not.toBeNull();
      expect(document.activeElement).toBe(by('many'));
      done();
    } finally {
      screen.restore();
    }
  });

  it('options that arrive while the list is open bring the search box, and focus goes into it', async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    document.body.appendChild(fixture.nativeElement);
    fixture.componentRef.setInput('loading', true);
    await settle(fixture);
    const trigger = fixture.nativeElement.querySelector('[data-part="select-trigger"]') as HTMLButtonElement;
    trigger.focus();
    trigger.click();
    await settle(fixture);
    fixture.componentRef.setInput('options', MANY);
    fixture.componentRef.setInput('loading', false);
    await settle(fixture);
    expect(trigger.getAttribute('aria-expanded'), 'the list stays open').toBe('true');
    expect(document.activeElement).toBe(document.querySelector('[data-part="select-search"]'));
    fixture.nativeElement.remove();
  });

  it('keys that follow the typing before the page has drawn act on the rows for the text in the box', async () => {
    const { fixture, by, done } = await render();
    for (const [text, keys, wanted] of [
      ['region 3', ['ArrowDown', 'Enter'], 'region-3'],
      ['region 1', ['ArrowDown', 'ArrowDown', 'Enter'], 'region-11'],
      ['region 2', ['Enter'], 'region-2'],
    ] as const) {
      by('many')!.click();
      await settle(fixture);
      const box = by('many-search') as HTMLInputElement;
      box.value = text;
      box.dispatchEvent(new Event('input'));
      for (const name of keys) key(box, name);
      await settle(fixture);
      expect(fixture.componentInstance.picked(), `${text}, then ${keys.join(', ')}`).toBe(wanted);
      expect(by('many')!.getAttribute('aria-expanded')).toBe('false');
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
    const fixture = TestBed.createComponent(NasSelect<string>);
    document.body.appendChild(fixture.nativeElement);
    for (const [name, value] of Object.entries({
      label: 'Region',
      options: [{ value: 'all', label: 'All' }],
      value: 'region-9',
      failed: true,
    }))
      fixture.componentRef.setInput(name, value);
    let retries = 0;
    (fixture.componentInstance as unknown as { retry: { subscribe(heard: () => void): void } }).retry.subscribe(() => retries++);
    await settle(fixture);
    const trigger = fixture.nativeElement.querySelector('[data-part="select-trigger"]') as HTMLButtonElement;
    expect(trigger.getAttribute('aria-label'), 'its key, unmarked').toBe('Region: region-9');
    expect(fixture.nativeElement.querySelector('[data-part="select-stale"]')).toBeNull();
    trigger.focus();
    trigger.click();
    await settle(fixture);
    const line = document.querySelector('[data-part="list-failed"]')!;
    expect(line.textContent?.trim()).toBe('Could not load options');
    expect(trigger.getAttribute('aria-describedby')).toBe(line.id);
    expect(rows(), 'what is here, then Retry').toEqual(['All', 'Retry']);
    key(trigger, 'End');
    key(trigger, 'Enter');
    await settle(fixture);
    expect([retries, fixture.componentInstance.value(), trigger.getAttribute('aria-expanded')], 'told, nothing picked').toEqual([
      1,
      'region-9',
      'true',
    ]);
    fixture.componentRef.setInput('loading', true);
    await settle(fixture);
    expect(document.querySelector('[data-part="list-failed"]'), 'loading again').toBeNull();
    fixture.componentRef.setInput('loading', false);
    fixture.componentRef.setInput('failed', false);
    fixture.componentRef.setInput('options', FEW);
    await settle(fixture);
    expect(fixture.nativeElement.querySelector('[data-part="select-stale"]'), 'every option here: now it is known').not.toBeNull();
    fixture.nativeElement.remove();
  });
});

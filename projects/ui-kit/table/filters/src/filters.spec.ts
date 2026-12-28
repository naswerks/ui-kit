import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { memorySource, settleTable, testPeople } from '../../../test-support/table';
import { NasColumnFilter, NasFilterChips, type NasColumnFilters } from './filters';

@Component({
  imports: [NasTable, NasColumnFilter, NasFilterChips],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-filter-chips [source]="source" [labels]="{ team: 'Team', status: 'Status' }" testId="chips" />
    <table class="table" [nasTable]="source">
      <thead>
        <tr>
          <th>Name</th>
          <th>Team</th>
          <th>Status</th>
        </tr>
        <tr>
          <th><input aria-label="Name" nasColumnFilter="name" [nasColumnFilterDelay]="20" /></th>
          <th><input aria-label="Team" nasColumnFilter="team" [nasColumnFilterDelay]="20" /></th>
          <th>
            <select aria-label="Status" nasColumnFilter="status">
              <option value=""></option>
              <option>active</option>
              <option>away</option>
            </select>
          </th>
        </tr>
      </thead>
    </table>
  `,
})
class Host {
  readonly made = memorySource<NasColumnFilters>(testPeople(30), { filter: {} });
  readonly source = this.made.source;
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

describe('filters', () => {
  it("a column's filter slot sets its key: typing waits for a pause, a pick asks at once; each a new version", async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source, requests } = fixture.componentInstance.made;
    const team = el.querySelector('input[aria-label="Team"]') as HTMLInputElement;
    team.value = 'So';
    team.dispatchEvent(new Event('input'));
    team.value = 'South';
    team.dispatchEvent(new Event('input'));
    const asked = requests.length;
    await wait(5);
    expect(requests.length, 'nothing while typing').toBe(asked);
    await wait(30);
    await settleTable(fixture);
    expect(source.filter()).toEqual({ team: 'South' });
    expect(requests.length, 'one request for the pause').toBe(asked + 1);

    const status = el.querySelector('select') as HTMLSelectElement;
    status.value = 'away';
    status.dispatchEvent(new Event('change'));
    await settleTable(fixture);
    expect(source.filter()).toEqual({ team: 'South', status: 'away' });
    expect(source.rows().every((p) => p.team === 'South' && p.status === 'away')).toBe(true);
  });

  it('the chips show the filter, a chip removes its column, Clear all removes every one, and the slots follow', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const { source } = fixture.componentInstance.made;
    expect(el.querySelector('nas-filter-chips li'), 'no filter, no chips').toBeNull();
    void source.setFilter({ team: 'North', status: 'active' });
    await settleTable(fixture);
    const chips = () => [...el.querySelectorAll('[data-part="filter-chip"]')].map((c) => c.textContent?.trim());
    expect(chips()).toEqual(['Team: North', 'Status: active']);
    expect((el.querySelector('input[aria-label="Team"]') as HTMLInputElement).value, 'the slot shows the filter').toBe('North');
    const remove = el.querySelector('[data-testid="chips-remove-team"]') as HTMLButtonElement;
    expect(remove.getAttribute('aria-label')).toBe('Remove Team: North');
    remove.click();
    await settleTable(fixture);
    expect([source.filter(), chips()]).toEqual([{ status: 'active' }, ['Status: active']]);
    expect((el.querySelector('input[aria-label="Team"]') as HTMLInputElement).value).toBe('');
    expect(document.activeElement?.getAttribute('data-part'), 'focus moves to the chip now in its place').toBe('filter-chip-remove');
    (el.querySelector('[data-testid="chips-clear"]') as HTMLButtonElement).click();
    await settleTable(fixture);
    expect([source.filter(), chips()]).toEqual([{}, []]);
  });

  it('typing that has been asked for is not asked for again as the slot loses focus', async () => {
    const fixture = TestBed.createComponent(Host);
    await settleTable(fixture);
    const { source, requests } = fixture.componentInstance.made;
    const team = (fixture.nativeElement as HTMLElement).querySelector('input[aria-label="Team"]') as HTMLInputElement;
    team.value = 'South';
    team.dispatchEvent(new Event('input'));
    await wait(30);
    await settleTable(fixture);
    void source.setPage(2);
    await settleTable(fixture);
    const asked = requests.length;
    // A browser fires `change` as focus leaves a box whose text has changed since focus came.
    team.dispatchEvent(new Event('change'));
    await settleTable(fixture);
    expect([requests.length, source.filter()]).toEqual([asked, { team: 'South' }]);
  });

  it('with every chip gone, by Clear all or one by one, focus stays where the chips were', async () => {
    for (const last of ['chips-clear', 'chips-remove-team']) {
      const fixture = TestBed.createComponent(Host);
      document.body.append(fixture.nativeElement as HTMLElement);
      await settleTable(fixture);
      const el = fixture.nativeElement as HTMLElement;
      const chips = el.querySelector('nas-filter-chips') as HTMLElement;
      expect([chips.hasAttribute('tabindex'), chips.hasAttribute('role')]).toEqual([false, false]);
      void fixture.componentInstance.source.setFilter({ team: 'North' });
      await settleTable(fixture);
      const button = el.querySelector(`[data-testid="${last}"]`) as HTMLButtonElement;
      button.focus();
      button.click();
      await settleTable(fixture);
      expect(chips.querySelector('button')).toBeNull();
      expect(document.activeElement === chips, last).toBe(true);
      expect([chips.getAttribute('role'), chips.getAttribute('aria-label'), chips.getAttribute('tabindex')]).toEqual([
        'group',
        'Filters',
        '-1',
      ]);
      chips.blur();
      await settleTable(fixture);
      expect([chips.hasAttribute('tabindex'), chips.hasAttribute('role'), chips.hasAttribute('aria-label')]).toEqual([false, false, false]);
      fixture.destroy();
    }
  });
});

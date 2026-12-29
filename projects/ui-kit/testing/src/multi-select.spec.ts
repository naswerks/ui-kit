import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { multiSelectChips, multiSelectRows, openMultiSelect, removeFromMultiSelect, toggleInMultiSelect } from './multi-select';

const COUNTRIES: NasOption<string>[] = [
  { value: 'at', label: 'Austria' },
  { value: 'be', label: 'Belgium', disabled: true, disabledReason: 'from the region' },
  { value: 'ca', label: 'Canada' },
  { value: 'dk', label: 'Denmark' },
];

@Component({
  imports: [NasMultiSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-multi-select label="Countries" [options]="countries" [(value)]="picked" selectAll [summaryAfter]="2" />`,
})
class Host {
  readonly countries = COUNTRIES;
  readonly picked = signal<readonly string[]>(['at', 'be']);
}

@Component({
  imports: [NasMultiSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-multi-select label="Countries" [options]="countries" [(value)]="picked" removable />`,
})
class RemovableHost {
  readonly countries = COUNTRIES;
  readonly picked = signal<readonly string[]>(['at', 'be', 'dk']);
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((done) => setTimeout(done, 0));
  fixture.detectChanges();
}

describe('the multi-select drivers', () => {
  it('the rows are the options alone, never the select-all row; the chips are the picks alone, never the count', async () => {
    const fixture = TestBed.createComponent(Host);
    await settle(fixture);
    const scope = fixture.nativeElement as HTMLElement;
    expect(multiSelectChips(scope)).toEqual(['Austria', 'Belgium']);
    openMultiSelect(scope);
    await settle(fixture);
    expect(multiSelectRows(scope).map((row) => [row.label, row.ticked, row.locked, row.reason])).toEqual([
      ['Austria', true, false, null],
      ['Belgium', true, true, 'from the region'],
      ['Canada', false, false, null],
      ['Denmark', false, false, null],
    ]);
    await toggleInMultiSelect(scope, 'Canada', () => settle(fixture));
    await settle(fixture);
    expect(fixture.componentInstance.picked()).toEqual(['at', 'be', 'ca']);
    expect(multiSelectChips(scope), 'past two picks the trigger shows a count, no chips').toEqual([]);
  });

  it("a chip's remove button takes its pick off; a chip's label never holds the button's name, and a locked option has no button", async () => {
    const fixture = TestBed.createComponent(RemovableHost);
    await settle(fixture);
    const scope = fixture.nativeElement as HTMLElement;
    expect(multiSelectChips(scope)).toEqual(['Austria', 'Belgium', 'Denmark']);
    removeFromMultiSelect(scope, 'Denmark');
    await settle(fixture);
    expect(fixture.componentInstance.picked()).toEqual(['at', 'be']);
    expect(multiSelectChips(scope)).toEqual(['Austria', 'Belgium']);
    expect(() => removeFromMultiSelect(scope, 'Belgium')).toThrow(/no remove button for "Belgium"/);
  });
});

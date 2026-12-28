import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { openSelect, pickInSelect, selectRows, selectState } from '@naswerks/ui-kit/testing';

@Component({
  imports: [NasSelect],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-select label="Region" [options]="options" [(value)]="region" />`,
})
class Host {
  readonly options: NasOption<string>[] = [
    { value: 'north', label: 'North' },
    { value: 'south', label: 'South' },
  ];
  readonly region = signal<string | null>('north');
}

describe('a host spec through the packed testing entry', () => {
  it('opens a select, picks in it, and reads its state', async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await settle();
    openSelect(fixture.nativeElement);
    await settle();
    expect(selectRows(fixture.nativeElement).map((row) => row.label)).toEqual(['North', 'South']);
    await pickInSelect(fixture.nativeElement, 'South', settle);
    await settle();
    expect(fixture.componentInstance.region()).toBe('south');
    expect(selectState(fixture.debugElement, 'nas-select').label).toBe('South');
    fixture.nativeElement.remove();
  });
});

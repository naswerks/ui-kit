import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUiKit } from '../ui-kit/ui-kit';
import { NasTestId, testIdKey, testIdOf } from './test-id';

@Component({
  imports: [NasTestId],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<button type="button" [nasTestId]="id()">Save</button>`,
})
class Host {
  readonly id = signal<string | null>('save');
}

describe('[nasTestId]', () => {
  it("writes the id on its element under the host's attribute, and takes it off for null", () => {
    TestBed.configureTestingModule({ providers: [provideUiKit({ testIdAttribute: 'data-qa' })] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.getAttribute('data-qa')).toBe('save');
    fixture.componentInstance.id.set(null);
    fixture.detectChanges();
    expect(button.hasAttribute('data-qa')).toBe(false);
  });

  it("a piece's id comes from its part's; a key's spaces become one _", () => {
    expect([testIdOf('rename', 'title'), testIdOf(null, 'title')]).toEqual(['rename-title', null]);
    expect(testIdKey('North  East')).toBe('North_East');
  });
});

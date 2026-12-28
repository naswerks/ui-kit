import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasAriaIds } from './aria-ids';

@Component({
  imports: [NasAriaIds],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<input aria-describedby="own" [nasDescribedBy]="hint()" [nasControls]="['list', null]" aria-label="Search" />`,
})
class Host {
  readonly hint = signal<string | null>('hint');
}

describe('[nasDescribedBy], [nasLabelledBy], [nasControls]', () => {
  it("adds its ids to the element's own list and takes away only its own, never the whole attribute", () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;
    expect(input.getAttribute('aria-describedby')).toBe('own hint');
    expect(input.getAttribute('aria-controls')).toBe('list');
    fixture.componentInstance.hint.set('error');
    fixture.detectChanges();
    expect(input.getAttribute('aria-describedby')).toBe('own error');
    fixture.componentInstance.hint.set(null);
    fixture.detectChanges();
    expect(input.getAttribute('aria-describedby'), "the element's own id stays").toBe('own');
  });
});

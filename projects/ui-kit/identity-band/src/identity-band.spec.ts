import { TestBed } from '@angular/core/testing';
import { Component, provideZonelessChangeDetection, ChangeDetectionStrategy } from '@angular/core';
import { NasIdentityBand } from './identity-band';

/** A pane leading with the band: its name, its figures, its acts. */
@Component({
  imports: [NasIdentityBand],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-identity-band part="order-band">
    <span band-name data-testid="name">Order #42</span>
    <span band-figures data-testid="figures">38 lines</span>
    <button band-actions type="button" data-testid="act">Print</button>
  </nas-identity-band>`,
})
class PaneHost {}

/**
 * The identity band: the voice's tint at 10 %, its edge at 20 %, and three places in order.
 */
describe('nas-identity-band', () => {
  it("the band's classes, and its three places in order: the name, the figures, the acts", async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(PaneHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const header = (fixture.nativeElement as HTMLElement).querySelector('header') as HTMLElement;
    expect(header.getAttribute('class')).toBe('flex min-h-11 items-center gap-2 border-b border-primary/20 bg-primary/10 px-3 py-1.5');
    expect(header.getAttribute('data-part')).toBe('order-band');
    const name = header.firstElementChild as HTMLElement;
    expect(name.getAttribute('class'), "the name's place takes the room").toBe('flex min-w-0 flex-1 items-center gap-2 self-stretch');
    expect(name.querySelector('[data-testid="name"]')).not.toBeNull();
    expect([...header.children].map((c) => c.getAttribute('data-testid') ?? c.firstElementChild?.getAttribute('data-testid'))).toEqual([
      'name',
      'figures',
      'act',
    ]);
  });
});

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUiKit } from '../ui-kit/ui-kit';
import { NasGlyph } from './glyph';

@Component({ selector: 'spec-star', changeDetection: ChangeDetectionStrategy.OnPush, template: `<span data-star>★</span>` })
class Star {}

@Component({
  imports: [NasGlyph],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-glyph name="check" /><nas-glyph name="next" /><nas-glyph name="star" /><nas-glyph name="inline-star" />`,
})
class Host {}

describe('nas-glyph', () => {
  const render = () => {
    TestBed.configureTestingModule({
      providers: [provideUiKit({ glyphs: { star: Star, 'inline-star': { component: Star, inline: true } } })],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('nas-glyph')];
  };

  it('draws a kit glyph as its paths, hidden from a screen reader, named on its element', () => {
    const [check] = render();
    expect([check!.getAttribute('aria-hidden'), check!.getAttribute('data-glyph')]).toEqual(['true', 'check']);
    expect(check!.querySelector('svg path')?.getAttribute('d')).toBe('M6 12.75l3.75 3.75L18 8.25');
  });

  it('a glyph that points along the line turns right to left; one that does not stays', () => {
    const [check, next] = render();
    expect(next!.classList.contains('rtl:-scale-x-100')).toBe(true);
    expect(check!.classList.contains('rtl:-scale-x-100')).toBe(false);
  });

  it("a host's registered component draws in its place; registered inline, the glyph's own box gives way", () => {
    const [, , star, inline] = render();
    expect(star!.querySelector('[data-star]')).not.toBeNull();
    expect(star!.classList.contains('inline-block')).toBe(true);
    expect([inline!.classList.contains('contents'), inline!.classList.contains('inline-block')]).toEqual([true, false]);
  });
});

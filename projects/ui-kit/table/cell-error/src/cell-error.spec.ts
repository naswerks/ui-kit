import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasCellError } from './cell-error';

@Component({
  imports: [NasCellError],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<table>
    <tbody>
      <tr>
        <td>12.5 <nas-cell-error message="Above the limit of 10" testId="reading" /></td>
      </tr>
    </tbody>
  </table>`,
})
class Host {}

describe('cell error', () => {
  it('one mark: the error glyph in a button that takes focus, its words its name and its tooltip, in the error ink', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const button = (fixture.nativeElement as HTMLElement).querySelector('[data-testid="reading"]') as HTMLButtonElement;
    expect([button.localName, button.type, button.getAttribute('aria-label'), button.getAttribute('data-part')]).toEqual([
      'button',
      'button',
      'Above the limit of 10',
      'cell-error',
    ]);
    expect(button.classList).toContain('nas-text-error');
    expect(
      button.querySelector('nas-glyph')?.getAttribute('data-glyph') ?? button.querySelector('[data-glyph]')?.getAttribute('data-glyph'),
    ).toBe('error');
  });
});

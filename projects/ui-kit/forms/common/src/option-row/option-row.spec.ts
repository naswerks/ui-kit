import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expectGolden, goldenPath, serializeForGolden } from '../../../../test-support/dom-golden';
import { NasRow } from '../row/row';
import { badgeClass, type NasOption } from '../option/option';
import { NasOptionRow } from './option-row';

const TEAM: NasOption<string> = {
  value: 'team',
  label: 'Team',
  badges: [{ text: 'default', tone: 'primary' }],
  note: 'by the month',
  title: 'the plan most teams pick',
};
const FREE: NasOption<string> = {
  value: 'free',
  label: 'Free',
  disabled: true,
  disabledReason: 'no longer sold',
  note: 'never shown: the reason wins',
};
const EDITOR: NasOption<string> = { value: 'editor', label: 'Editor', disabled: true, disabledReason: 'from the group Support' };

@Component({
  imports: [NasOptionRow, NasRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <nas-option-row data-row="picked" [option]="team" [selected]="true" [highlighted]="true" />
    <nas-option-row data-row="disabled" [option]="free" />
    <nas-option-row data-row="locked" [option]="editor" [selected]="true" mark="checkbox" />
    <nas-option-row data-row="plain" [option]="team" mark="none" />
    <nas-option-row data-row="drawn" [option]="team" [selected]="true" [template]="custom" />
    <ng-template nasRow #custom let-option let-selected="selected"
      ><b data-part="custom">{{ option.label }}{{ selected ? ' ✓' : '' }}</b></ng-template
    >`,
})
class RowsHost {
  readonly team = TEAM;
  readonly free = FREE;
  readonly editor = EDITOR;
}

describe('NasOptionRow (one row of the list panel)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  async function render() {
    const fixture = TestBed.createComponent(RowsHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return { el, row: (name: string) => el.querySelector(`[data-row="${name}"]`) as HTMLElement };
  }

  it('draws each kind of row: the picked one checked in primary, a disabled one saying why, a locked tick, no mark, a template', async () => {
    const { el, row } = await render();
    const picked = row('picked');
    expect(picked.getAttribute('data-selected')).toBe('true');
    expect(picked.hasAttribute('data-highlighted'), "the keyboard's place, tinted").toBe(true);
    expect(picked.getAttribute('title'), "the row's own hover").toBe('the plan most teams pick');
    expect(picked.querySelector('[data-part="option-check"] svg'), 'the check').not.toBeNull();
    expect(picked.querySelector('[data-part="option-label"]')?.classList.contains('nas-text-primary')).toBe(true);
    expect(picked.querySelector('[data-part="option-note"]')?.textContent?.trim(), 'quiet text on the right').toBe('by the month');

    expect(row('disabled').querySelector('[data-part="option-note"]')?.textContent?.trim(), 'why it cannot be picked').toBe(
      'no longer sold',
    );
    expect(row('disabled').hasAttribute('data-selected')).toBe(false);

    const locked = row('locked').querySelector('input[type="checkbox"]') as HTMLInputElement;
    expect([locked.checked, locked.disabled]).toEqual([true, true]);
    expect(row('plain').querySelector('[data-part="option-check"], input'), 'no mark').toBeNull();
    expect(row('drawn').querySelector('[data-part="custom"]')?.textContent, 'the row template draws the inside').toBe('Team ✓');
    expect(row('drawn').querySelector('[data-part="option-label"]'), 'in place of the default').toBeNull();

    expectGolden(goldenPath('ui', 'option-row--kinds.html'), serializeForGolden(el));
  });

  it("a badge wears its tone's color, softly; one with no tone, or a neutral one, is outlined", () => {
    for (const tone of ['primary', 'info', 'success', 'warning', 'error'] as const) {
      expect(badgeClass({ text: 'new', tone }), tone).toBe(`badge badge-xs badge-soft badge-${tone}`);
    }
    for (const tone of ['neutral', null, undefined] as const) {
      expect(badgeClass({ text: 'new', tone }), String(tone)).toBe('badge badge-xs badge-outline');
    }
  });

  it("wears the one row look: the shared tint, written once with the menu's row", async () => {
    const { row } = await render();
    const classes = [...row('plain').classList];
    expect(classes).toEqual(
      expect.arrayContaining(['hover:bg-primary/10', 'data-highlighted:bg-primary/10', 'cursor-pointer', 'aria-disabled:opacity-50']),
    );
  });
});

import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Listbox } from '@angular/aria/listbox';
import { uiKitDefaults } from '@naswerks/ui-kit/core';
import { expectGolden, goldenPath, serializeForGolden } from '../../../../test-support/dom-golden';
import type { NasOption } from '../option/option';
import { NasOptionList } from './option-list';

const PLANS: NasOption<string>[] = [
  { value: '', label: 'Default plan', note: 'Team' },
  { value: 'team', label: 'Team', group: 'For work' },
  { value: 'business', label: 'Business', group: 'For work', disabled: true, disabledReason: 'not sold in this country' },
  { value: 'free', label: 'Free', group: 'For one person' },
];

/** The list panel's body on its engine, as the panel mounts it: its host the listbox. */
@Component({
  imports: [Listbox, NasOptionList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <nas-option-list
    ngListbox
    id="plans"
    focusMode="activedescendant"
    selectionMode="explicit"
    tabindex="0"
    [value]="engine()"
    [options]="options()"
    [picked]="picked()"
    [empty]="empty()"
    [more]="more()"
    [extraClass]="surface()"
  />`,
})
class ListHost {
  readonly options = signal<NasOption<string>[]>(PLANS);
  /** What the engine holds: every pick, the disabled one too (the panel's rule). */
  readonly engine = signal<string[]>(['business']);
  /** What the opener holds picked: the disabled Business, picked before it was withdrawn. */
  readonly picked = signal<readonly string[]>(['business']);
  readonly empty = signal<string | null>('Nothing to choose');
  readonly more = signal(0);
  readonly surface = signal(['nas-float', uiKitDefaults('en-US').looks.listPanel].join(' '));
}

describe("NasOptionList (the list panel's body)", () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  async function render(change: (host: ListHost) => void = () => undefined) {
    const fixture = TestBed.createComponent(ListHost);
    change(fixture.componentInstance);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, list: el.querySelector('nas-option-list') as HTMLElement };
  }

  async function settle(fixture: ComponentFixture<unknown>) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }

  it("draws the options under their group headings, each row the option itself, the picked row from the opener's keys", async () => {
    const { el, list } = await render();
    expect(list.getAttribute('role')).toBe('listbox');
    expect([...list.querySelectorAll('[role="group"]')].map((g) => g.getAttribute('aria-label'))).toEqual(['For work', 'For one person']);
    const rows = [...list.querySelectorAll('[role="option"]')];
    expect(rows.map((r) => r.id)).toEqual(['plans-option-', 'plans-option-team', 'plans-option-business', 'plans-option-free']);
    const business = rows[2];
    expect(business.hasAttribute('data-selected'), 'the disabled pick the opener holds is drawn picked').toBe(true);
    expect(business.querySelector('[data-part="option-check"] nas-glyph[data-glyph="check"]'), 'with its check').not.toBeNull();
    expect(business.getAttribute('aria-selected'), 'and heard picked: the engine holds it').toBe('true');
    expect(business.getAttribute('aria-disabled')).toBe('true');
    expect(list.querySelector('[data-part="list-empty"]'), 'options: no empty line').toBeNull();
    expectGolden(goldenPath('ui', 'option-list--groups.html'), serializeForGolden(el));
  });

  it("a cut list's last line and an empty list's line are quiet lines, never options; the cut line has its id", async () => {
    const cut = await render((host) => host.more.set(12));
    const line = cut.list.querySelector('[data-part="list-cut"]')!;
    expect(line.textContent?.trim()).toBe('and 12 more. Keep typing to narrow the list.');
    expect([line.getAttribute('role'), line.id]).toEqual(['presentation', 'plans-cut']);

    const empty = await render((host) => host.options.set([]));
    expect(empty.list.querySelector('[data-part="list-empty"]')?.textContent?.trim()).toBe('Nothing to choose');
    expect(empty.list.querySelectorAll('[role="option"]').length).toBe(0);
    expectGolden(goldenPath('ui', 'option-list--empty.html'), serializeForGolden(empty.el));
  });

  it('wears the surface its panel hands it', async () => {
    const { list } = await render();
    expect([...list.classList]).toEqual(expect.arrayContaining(['w-full', 'rounded-box', 'shadow-xl', 'max-h-72']));
  });

  it('its host is a block, whatever surface it wears: rows that come and go never redraw what stands beside it', async () => {
    const { list } = await render((host) => host.surface.set(''));
    expect(list.classList.contains('block')).toBe(true);
  });
});

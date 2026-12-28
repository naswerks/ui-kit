import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasRow, type NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NAS_KEY, pressKey } from '@naswerks/ui-kit/testing';
import { NasMenu } from './menu';

const ACTIONS: NasMenuItem[] = [
  { id: 'rename', label: 'Rename' },
  { id: 'archive', label: 'Archive', disabled: true },
  { id: 'delete', label: 'Delete', danger: true },
];

@Component({
  imports: [NasMenu, NasRow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <nas-menu label="Row actions" [items]="actions">
    <ng-template [nasRow]="actions" let-action
      ><span data-part="custom-action">{{ action.label }} · {{ action.id }}</span></ng-template
    >
  </nas-menu>`,
})
class RowTemplateHost {
  readonly actions = ACTIONS;
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('NasMenu (actions behind one button)', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  async function render(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(NasMenu);
    fixture.componentRef.setInput('items', ACTIONS);
    fixture.componentRef.setInput('label', 'Row actions');
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    const picked: string[] = [];
    fixture.componentInstance.picked.subscribe((id) => picked.push(id));
    await settle(fixture);
    const trigger = (fixture.nativeElement as HTMLElement).querySelector('[data-part="menu-trigger"]') as HTMLButtonElement;
    return { fixture, trigger, picked };
  }

  const menu = () => document.querySelector('[data-part="menu-list"]') as HTMLElement | null;
  const items = () => [...(menu()?.querySelectorAll('[data-action]') ?? [])] as HTMLButtonElement[];

  it('a pill names the menu; an icon trigger is three dots with the name as its label', async () => {
    const pill = await render();
    expect(pill.trigger.textContent).toContain('Row actions');
    expect(pill.trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(pill.trigger.classList.contains('btn-outline')).toBe(true);

    const icon = await render({ variant: 'icon' });
    expect(icon.trigger.getAttribute('aria-label')).toBe('Row actions');
    expect(icon.trigger.classList.contains('btn-ghost')).toBe(true);
    expect(icon.trigger.querySelector('nas-glyph')?.getAttribute('data-glyph')).toBe('more');
  });

  it("its sizes are the pickers' scale: md, sm (the default) and xs", async () => {
    expect([...(await render({ size: 'md' })).trigger.classList].filter((c) => /^btn-(xs|sm)$/.test(c))).toEqual([]);
    expect((await render()).trigger.classList.contains('btn-sm')).toBe(true);
    expect((await render({ size: 'xs', variant: 'icon' })).trigger.classList.contains('btn-xs')).toBe(true);
  });

  it('opens a menu on the first item; a dangerous action reads red, a disabled one is marked', async () => {
    const { fixture, trigger } = await render();
    trigger.click();
    await settle(fixture);
    expect(menu()?.getAttribute('role')).toBe('menu');
    expect(items().map((i) => i.getAttribute('role'))).toEqual(['menuitem', 'menuitem', 'menuitem']);
    expect(document.activeElement).toBe(items()[0]);
    expect(items()[2].classList.contains('nas-text-error')).toBe(true);
    expect(items()[1].getAttribute('aria-disabled')).toBe('true');
  });

  it('running an item emits its id, closes, and hands focus back', async () => {
    const { fixture, trigger, picked } = await render();
    trigger.click();
    await settle(fixture);
    items()[2].click();
    await settle(fixture);
    expect(picked).toEqual(['delete']);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('the trigger controls the open menu; Tab closes it at once with focus back on the trigger', async () => {
    const { fixture, trigger, picked } = await render();
    trigger.click();
    await settle(fixture);
    expect(trigger.getAttribute('aria-controls')).toBe(menu()!.id);
    pressKey(document.activeElement!, 'Tab', NAS_KEY.tab);
    expect(menu(), 'gone in the same task').toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(picked).toEqual([]);
  });

  it('a disabled item does nothing', async () => {
    const { fixture, trigger, picked } = await render();
    trigger.click();
    await settle(fixture);
    items()[1].click();
    await settle(fixture);
    expect(picked).toEqual([]);
  });

  it('the keyboard: Arrow Down opens, a disabled item is reached but never runs, Escape closes', async () => {
    const { fixture, trigger, picked } = await render();
    pressKey(trigger, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(document.activeElement).toBe(items()[0]);
    // A menu keeps its disabled items reachable (the ARIA menu pattern), so a reader hears that they exist.
    pressKey(document.activeElement!, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(document.activeElement).toBe(items()[1]);
    pressKey(document.activeElement!, 'Enter', NAS_KEY.enter);
    await settle(fixture);
    expect(picked, 'Enter on a disabled item runs nothing').toEqual([]);
    pressKey(document.activeElement!, 'ArrowDown', NAS_KEY.down);
    await settle(fixture);
    expect(document.activeElement).toBe(items()[2]);
    pressKey(document.activeElement!, 'Escape', NAS_KEY.escape);
    await settle(fixture);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(picked).toEqual([]);
  });

  it('open is read-only state, told by opened and closed', async () => {
    const { fixture, trigger } = await render();
    const told: string[] = [];
    fixture.componentInstance.opened.subscribe(() => told.push('opened'));
    fixture.componentInstance.closed.subscribe(() => told.push('closed'));
    trigger.click();
    await settle(fixture);
    expect(fixture.componentInstance.open()).toBe(true);
    items()[0].click();
    await settle(fixture);
    expect(fixture.componentInstance.open()).toBe(false);
    expect(told).toEqual(['opened', 'closed']);
  });

  it("a row template draws an action's inside; the row stays the action", async () => {
    const fixture = TestBed.createComponent(RowTemplateHost);
    await settle(fixture);
    ((fixture.nativeElement as HTMLElement).querySelector('[data-part="menu-trigger"]') as HTMLButtonElement).click();
    await settle(fixture);
    expect(items().map((i) => i.querySelector('[data-part="custom-action"]')?.textContent)).toEqual([
      'Rename · rename',
      'Archive · archive',
      'Delete · delete',
    ]);
    expect(items().map((i) => i.getAttribute('role'))).toEqual(['menuitem', 'menuitem', 'menuitem']);
  });

  it('a letter moves to the next item whose label starts with it', async () => {
    const { fixture, trigger } = await render();
    trigger.click();
    await settle(fixture);
    pressKey(document.activeElement!, 'd', 68);
    await settle(fixture);
    expect(document.activeElement).toBe(items()[2]);
  });
});

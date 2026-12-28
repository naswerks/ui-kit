import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasContextMenu } from './context-menu';
import { NasMenu } from './menu';

const ITEMS: NasMenuItem[] = [
  { id: 'rename', label: 'Rename', icon: 'pencil' },
  {
    id: 'move',
    label: 'Move to',
    items: [
      { id: 'inbox', label: 'Inbox' },
      { id: 'archive', label: 'Archive', items: [{ id: 'archive-2025', label: '2025' }] },
    ],
  },
  { id: 'delete', label: 'Delete', danger: true },
];

@Component({
  imports: [NasMenu, NasContextMenu],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-menu label="Row actions" [items]="items" testId="row" (picked)="picked.push($event)" />
    <div
      tabindex="0"
      data-testid="card"
      [nasContextMenu]="items"
      nasContextMenuLabel="Card actions"
      nasContextMenuTestId="card-menu"
      (picked)="picked.push('card:' + $event)"
    >
      A card
    </div>
    <div tabindex="0" data-testid="board" [nasContextMenu]="items" nasContextMenuTestId="board-menu">
      <div tabindex="0" data-testid="row-inside" [nasContextMenu]="items" nasContextMenuTestId="inside-menu">A row</div>
      <div tabindex="0" data-testid="row-off" [nasContextMenu]="items" nasContextMenuTestId="off-menu" nasContextMenuDisabled>A row</div>
    </div>
    <dialog data-testid="dialog" open><div tabindex="0" data-testid="in-dialog" [nasContextMenu]="items">Inside</div></dialog>
  `,
})
class Host {
  readonly items = ITEMS;
  readonly picked: string[] = [];
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const key = (target: EventTarget, name: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }));
const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/**
 * THE MENU, GROWN: an icon per item, submenus opened by the arrow toward the line's end and by a press, Escape closing the innermost
 * menu alone, a pick in a submenu closing every menu and handing focus back; and the same items on a right-click, at the pointer,
 * inside the dialog the host sits in.
 */
describe('nas-menu — icons, submenus, right-click', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    return { fixture, done: () => fixture.nativeElement.remove() };
  };

  it("draws an item's icon, and marks an item that opens a submenu", async () => {
    const { fixture, done } = await render();
    by('row')!.click();
    await settle(fixture);
    expect(by('row-option-rename')!.querySelector('nas-glyph[data-glyph="pencil"]')).not.toBeNull();
    const move = by('row-option-move')!;
    expect(move.getAttribute('aria-haspopup')).toBe('true');
    expect(move.getAttribute('aria-expanded')).toBe('false');
    // A closed submenu is hidden by the browser's own popover rule, which a display class would override; open, it is as wide as
    // its rows.
    const submenu = by('row-panel-move')!.classList;
    expect([submenu.contains('block'), submenu.contains('w-full'), submenu.contains('w-max')]).toEqual([false, false, true]);
    done();
  });

  it('the arrow toward the line end opens a submenu, its first row active; Escape closes that submenu alone, focus on its item', async () => {
    const { fixture, done } = await render();
    by('row')!.click();
    await settle(fixture);
    const move = by('row-option-move')!;
    move.focus();
    key(move, 'ArrowRight');
    await settle(fixture);
    expect(move.getAttribute('aria-expanded')).toBe('true');
    // The submenu's first row is the active one; focus moving onto it is the browser lane's (jsdom shows no popover).
    expect(by('row-option-inbox')!.getAttribute('data-active')).toBe('true');
    key(by('row-option-inbox')!, 'Escape');
    await settle(fixture);
    expect(move.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement?.getAttribute('data-testid')).toBe('row-option-move');
    expect(by('row-panel'), 'the menu above stays open').not.toBeNull();
    done();
  });

  it('a key the opening item hears while its submenu is shown goes to the submenu, never to the menu above', async () => {
    const { fixture, done } = await render();
    by('row')!.click();
    await settle(fixture);
    const move = by('row-option-move')!;
    move.focus();
    key(move, 'ArrowRight');
    await settle(fixture);
    // The moment between the submenu drawing and focus reaching it: the submenu is shown and focus is still on its item.
    move.focus();
    key(move, 'ArrowDown');
    await settle(fixture);
    expect(by('row-option-archive')!.getAttribute('data-active'), "the submenu's next row is the active one").toBe('true');
    // Focus landing on that row is the browser lane's (jsdom focuses nothing inside a popover).
    expect(move.getAttribute('data-active'), 'the menu above stays on its item').toBe('true');
    expect(move.getAttribute('aria-expanded'), 'the submenu stays open').toBe('true');
    done();
  });

  it('Escape two levels down closes that level alone: the level above stays open', async () => {
    const { fixture, done } = await render();
    by('row')!.click();
    await settle(fixture);
    const move = by('row-option-move')!;
    move.focus();
    key(move, 'ArrowRight');
    await settle(fixture);
    const archive = by('row-option-archive')!;
    archive.focus();
    key(archive, 'ArrowDown');
    await settle(fixture);
    key(archive, 'ArrowRight');
    await settle(fixture);
    expect(archive.getAttribute('aria-expanded')).toBe('true');
    key(by('row-option-archive-2025')!, 'Escape');
    await settle(fixture);
    // The engine alone closes from the top menu's open item down, which would close the level above too; focus landing on the item
    // is the browser lane's (jsdom moves it on its own).
    expect([move.getAttribute('aria-expanded'), archive.getAttribute('aria-expanded')]).toEqual(['true', 'false']);
    done();
  });

  it('a pick two levels down closes every menu, emits its id and hands focus back to the trigger', async () => {
    const { fixture, done } = await render();
    by('row')!.click();
    await settle(fixture);
    by('row-option-move')!.click();
    await settle(fixture);
    by('row-option-archive')!.click();
    await settle(fixture);
    by('row-option-archive-2025')!.click();
    await settle(fixture);
    expect(fixture.componentInstance.picked).toEqual(['archive-2025']);
    expect(by('row-panel')).toBeNull();
    expect(document.activeElement).toBe(by('row'));
    done();
  });

  it('a right-click opens the same items at the pointer; a pick runs and focus goes back to the host', async () => {
    const { fixture, done } = await render();
    const card = by('card')!;
    card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 50 }));
    await settle(fixture);
    expect(by('card-menu-panel')?.getAttribute('role')).toBe('menu');
    expect(by('card-menu-panel')?.getAttribute('aria-label')).toBe('Card actions');
    by('card-menu-option-rename')!.click();
    await settle(fixture);
    expect(fixture.componentInstance.picked).toEqual(['card:rename']);
    expect(by('card-menu-panel')).toBeNull();
    expect(document.activeElement).toBe(card);
    done();
  });

  it('Shift+F10 opens it from the keyboard, and Escape closes it', async () => {
    const { fixture, done } = await render();
    const card = by('card')!;
    card.focus();
    key(card, 'F10', { shiftKey: true });
    await settle(fixture);
    expect(by('card-menu-panel')).not.toBeNull();
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(by('card-menu-panel')).toBeNull();
    expect(document.activeElement).toBe(card);
    done();
  });

  it('opened inside a dialog, the menu is drawn inside the dialog', async () => {
    const { fixture, done } = await render();
    by('in-dialog')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 10, clientY: 10 }));
    await settle(fixture);
    const menu = document.querySelector('[data-part="context-menu"]');
    expect(menu).not.toBeNull();
    expect(by('dialog')!.contains(menu)).toBe(true);
    done();
  });

  it('a right-click on a host inside another host opens the inner menu alone; one that is off leaves it to the outer', async () => {
    const { fixture, done } = await render();
    const press = () => new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 50 });
    by('row-inside')!.dispatchEvent(press());
    await settle(fixture);
    expect([!!by('inside-menu-panel'), !!by('board-menu-panel')]).toEqual([true, false]);
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    by('row-off')!.dispatchEvent(press());
    await settle(fixture);
    expect([!!by('off-menu-panel'), !!by('board-menu-panel')]).toEqual([false, true]);
    done();
  });

  it('Shift+F10 on a host inside another host opens the inner menu alone', async () => {
    const { fixture, done } = await render();
    by('row-inside')!.focus();
    key(by('row-inside')!, 'F10', { shiftKey: true });
    await settle(fixture);
    expect([!!by('inside-menu-panel'), !!by('board-menu-panel')]).toEqual([true, false]);
    done();
  });

  it('where a right-click opens the menu on the press, letting the button go leaves it open; the next press outside closes it', async () => {
    const { fixture, done } = await render();
    const card = by('card')!;
    const at = { bubbles: true, cancelable: true, clientX: 40, clientY: 50 };
    card.dispatchEvent(new PointerEvent('pointerdown', { ...at, button: 2 }));
    card.dispatchEvent(new MouseEvent('contextmenu', { ...at, button: 2 }));
    await settle(fixture);
    card.dispatchEvent(new MouseEvent('auxclick', { ...at, button: 2 }));
    await settle(fixture);
    expect(by('card-menu-panel'), 'the release of the same press').not.toBeNull();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle(fixture);
    expect(by('card-menu-panel'), 'a press elsewhere').toBeNull();
    done();
  });

  it('a right-click or a long press that a control inside the host has used opens no menu', async () => {
    const { fixture, done } = await render();
    const press = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 40, clientY: 50 });
    // A tooltip on a control shows its words on a long press, and uses the event.
    press.preventDefault();
    by('card')!.dispatchEvent(press);
    await settle(fixture);
    expect(by('card-menu-panel')).toBeNull();
    done();
  });
});

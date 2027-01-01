import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideUiKit } from '../ui-kit/ui-kit';
import { injectMovesMenu, type Move } from './moves-menu';

const MOVES: readonly Move[] = [
  { id: 'up', label: 'Move up', disabled: true },
  { id: 'down', label: 'Move down', separator: true },
  { id: 'narrow', label: 'Narrow', checked: false },
  { id: 'wide', label: 'Wide', checked: true },
];

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button #handle type="button" data-testid="handle">Move Team</button>
    <button type="button" data-testid="elsewhere">Elsewhere</button>
    <dialog open><button #inside type="button" data-testid="inside">Inside</button></dialog>
  `,
})
class Host {
  readonly menu = injectMovesMenu();
  readonly handle = viewChild.required<ElementRef<HTMLElement>>('handle');
  readonly inside = viewChild.required<ElementRef<HTMLElement>>('inside');
  readonly picked: string[] = [];
  readonly closed: boolean[] = [];
  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  show(host = this.handle().nativeElement, moves = MOVES): void {
    this.menu.show({
      host,
      label: 'Move Team',
      part: 'spec-moves',
      testId: 'team-moves',
      moves,
      pick: (id) => this.picked.push(id),
      closed: (refocus) => this.closed.push(refocus),
    });
  }
}

const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const key = (name: string) =>
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

/**
 * THE MENU OF MOVES: a `menu` drawn by hand over the page, its rows `menuitem`s and, for a size among several, `menuitemradio`s; the
 * first row a person can use has focus; the arrows, Home and End move along the rows; a row that cannot be used ignores a press;
 * Escape and Tab close it and say focus belongs back; a press outside and a scroll close it and say it does not.
 */
describe('the menu of moves', () => {
  const render = () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return { host: fixture.componentInstance, done: () => fixture.nativeElement.remove() };
  };

  it('a named menu of rows, each a menu item, a size a radio item that says whether it is the size; the first usable row has focus', () => {
    const { host, done } = render();
    host.show();
    const menu = by('team-moves-panel')!;
    expect([menu.getAttribute('role'), menu.getAttribute('aria-label'), menu.getAttribute('data-part')]).toEqual([
      'menu',
      'Move Team',
      'spec-moves',
    ]);
    const rows = [...menu.querySelectorAll('[data-move]')];
    expect(rows.map((row) => [row.getAttribute('role'), row.textContent, row.getAttribute('aria-checked')])).toEqual([
      ['menuitem', 'Move up', null],
      ['menuitem', 'Move down', null],
      ['menuitemradio', 'Narrow', 'false'],
      ['menuitemradio', 'Wide', 'true'],
    ]);
    expect(rows[0]!.getAttribute('aria-disabled')).toBe('true');
    expect(menu.querySelectorAll('[role="separator"]').length).toBe(1);
    expect(document.activeElement, 'the first row is off').toBe(by('team-moves-option-down'));
    expect(host.menu.open).toBe(true);
    host.menu.close();
    expect([by('team-moves-panel'), host.menu.open]).toEqual([null, false]);
    done();
  });

  it('takes the pointer wherever it is drawn: a dialog beside the page lets presses through, and what stands in it takes its own', () => {
    const { host, done } = render();
    host.show(host.inside().nativeElement);
    const menu = by('team-moves-panel')!;
    expect(menu.closest('dialog')).not.toBeNull();
    expect(menu.classList.contains('pointer-events-auto')).toBe(true);
    host.menu.close();
    done();
  });

  it('the arrows move along the rows and around the ends; Home and End go to the first and the last', () => {
    const { host, done } = render();
    host.show();
    const at = () => (document.activeElement as HTMLElement).dataset['move'];
    key('ArrowDown');
    expect(at()).toBe('narrow');
    key('End');
    expect(at()).toBe('wide');
    key('ArrowDown');
    expect(at(), 'around the end').toBe('up');
    key('ArrowUp');
    expect(at(), 'around the start').toBe('wide');
    key('Home');
    expect(at()).toBe('up');
    host.menu.close();
    done();
  });

  it('a press on a row tells its move and leaves the menu open; a row that is off tells nothing', () => {
    const { host, done } = render();
    host.show();
    by('team-moves-option-up')!.click();
    by('team-moves-option-wide')!.click();
    expect(host.picked).toEqual(['wide']);
    expect(host.menu.open).toBe(true);
    host.menu.close();
    done();
  });

  it('rows drawn again keep the keyboard where it was', () => {
    const { host, done } = render();
    host.show();
    key('End');
    host.menu.moves(MOVES.map((move) => (move.id === 'narrow' ? { ...move, checked: true } : move)));
    expect((document.activeElement as HTMLElement).dataset['move']).toBe('wide');
    expect(by('team-moves-option-narrow')!.getAttribute('aria-checked')).toBe('true');
    host.menu.close();
    done();
  });

  it('Escape and Tab close it and say focus belongs back; a press outside closes it and says it does not', () => {
    const { host, done } = render();
    host.show();
    key('Escape');
    expect([host.menu.open, host.closed]).toEqual([false, [true]]);
    host.show();
    key('Tab');
    expect([host.menu.open, host.closed]).toEqual([false, [true, true]]);
    host.show();
    const elsewhere = by('elsewhere')!;
    elsewhere.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    elsewhere.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect([host.menu.open, host.closed]).toEqual([false, [true, true, false]]);
    done();
  });

  it('a press on what opened it is not a press outside, and a scroll of the page closes it', () => {
    const { host, done } = render();
    host.show();
    const handle = by('handle')!;
    handle.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    handle.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(host.menu.open, 'the opener').toBe(true);
    document.dispatchEvent(new Event('scroll'));
    expect([host.menu.open, host.closed]).toEqual([false, [false]]);
    done();
  });

  it('opened from inside an open dialog it is drawn inside the dialog; the kit gives it its floating class and its test id attribute', () => {
    TestBed.configureTestingModule({ providers: [provideUiKit({ looks: { floating: 'house-floating' }, testIdAttribute: 'data-test' })] });
    const { host, done } = render();
    host.show(host.inside().nativeElement);
    const menu = document.querySelector<HTMLElement>('[data-test="team-moves-panel"]')!;
    expect(host.element.querySelector('dialog')!.contains(menu)).toBe(true);
    expect(['nas-float', 'house-floating'].every((name) => menu.classList.contains(name))).toBe(true);
    host.menu.close();
    done();
  });

  it('a menu its part leaves open goes with the part', () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    fixture.componentInstance.show();
    fixture.destroy();
    expect(by('team-moves-panel')).toBeNull();
  });
});

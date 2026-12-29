import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasTree, type NasTreeAction, type NasTreeNode } from './tree';

const TREE: NasTreeNode[] = [
  {
    key: 'reports',
    label: 'Reports',
    children: [
      { key: 'sales', label: 'Sales' },
      { key: 'costs', label: 'Costs', note: 'monthly' },
      {
        key: 'staff',
        label: 'Staff',
        children: [
          { key: 'pay', label: 'Pay' },
          { key: 'leave', label: 'Leave' },
        ],
      },
    ],
  },
  { key: 'settings', label: 'Settings' },
];

/** A thousand nodes: ten groups of a hundred. */
const MANY: NasTreeNode[] = Array.from({ length: 10 }, (_, g) => ({
  key: `group-${g}`,
  label: `Group ${g}`,
  children: Array.from({ length: 99 }, (_, i) => ({ key: `item-${g}-${i}`, label: `Item ${g}.${i}` })),
}));

@Component({
  imports: [NasTree],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-tree
      label="Access"
      testId="access"
      checkable
      [nodes]="nodes()"
      [(expanded)]="open"
      [(value)]="ticked"
      [invalid]="wrong()"
      [touched]="visited()"
      (committed)="told.push('committed')"
      (activated)="activated.push($event.key)"
    />
  `,
})
class Host {
  readonly nodes = signal<readonly NasTreeNode[]>(TREE);
  readonly open = signal<readonly string[]>(['reports']);
  readonly ticked = signal<readonly string[]>([]);
  readonly wrong = signal(false);
  readonly visited = signal(false);
  readonly told: string[] = [];
  readonly activated: string[] = [];
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 2; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const key = (target: EventTarget, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));

describe('nas-tree', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const tree = el.querySelector<HTMLElement>('[role="tree"]')!;
    const rows = () => [...el.querySelectorAll<HTMLElement>('[role="treeitem"]')];
    const row = (k: string) => el.querySelector<HTMLElement>(`[data-testid="access-node-${k}"]`)!;
    const active = () => tree.getAttribute('aria-activedescendant');
    return { fixture, host: fixture.componentInstance, el, tree, rows, row, active, done: () => fixture.nativeElement.remove() };
  };

  it('a flat list of tree items, each with its level, its place among its siblings and whether it is open', async () => {
    const { tree, rows, done } = await render();
    expect([tree.getAttribute('tabindex'), tree.getAttribute('aria-label'), tree.getAttribute('aria-multiselectable')]).toEqual([
      '0',
      'Access',
      'true',
    ]);
    expect(
      rows().map((r) => [
        r.getAttribute('data-key'),
        r.getAttribute('aria-level'),
        r.getAttribute('aria-posinset'),
        r.getAttribute('aria-setsize'),
        r.getAttribute('aria-expanded'),
      ]),
    ).toEqual([
      ['reports', '1', '1', '2', 'true'],
      ['sales', '2', '1', '3', null],
      ['costs', '2', '2', '3', null],
      ['staff', '2', '3', '3', 'false'],
      ['settings', '1', '2', '2', null],
    ]);
    done();
  });

  it('the keys: Down and Up move, Right opens then goes in, Left closes then goes out, Home and End, a letter', async () => {
    const { fixture, tree, row, active, done } = await render();
    tree.focus();
    expect(active()).toBe(row('reports').id);
    for (const name of ['ArrowDown', 'ArrowDown', 'ArrowDown']) key(tree, name);
    await settle(fixture);
    expect(active()).toBe(row('staff').id);
    key(tree, 'ArrowRight');
    await settle(fixture);
    expect(row('staff').getAttribute('aria-expanded'), 'Right opens').toBe('true');
    key(tree, 'ArrowRight');
    await settle(fixture);
    expect(active(), 'then goes in').toBe(row('pay').id);
    key(tree, 'ArrowLeft');
    await settle(fixture);
    expect(active(), 'Left on a leaf goes to its parent').toBe(row('staff').id);
    key(tree, 'ArrowLeft');
    await settle(fixture);
    expect(row('staff').getAttribute('aria-expanded'), 'then closes it').toBe('false');
    key(tree, 'End');
    await settle(fixture);
    expect(active()).toBe(row('settings').id);
    key(tree, 'Home');
    key(tree, 'c');
    await settle(fixture);
    expect(active(), 'a letter goes to the next row it begins').toBe(row('costs').id);
    done();
  });

  it('a space typed within a word is a letter of it, never a tick', async () => {
    const { fixture, host, tree, row, active, done } = await render();
    tree.focus();
    for (const letter of 'Staff ') key(tree, letter === ' ' ? ' ' : letter);
    await settle(fixture);
    expect(active(), 'the typeahead found Staff').toBe(row('staff').id);
    expect(host.ticked(), 'the space ticked nothing').toEqual([]);
    done();
  });

  it('Space ticks a node and all it holds; a node with some of its branch ticked reads partly ticked, its box by the property', async () => {
    const { fixture, host, tree, row, done } = await render();
    host.open.set(['reports', 'staff']);
    await settle(fixture);
    tree.focus();
    for (const name of ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown']) key(tree, name);
    key(tree, ' ');
    await settle(fixture);
    expect(host.ticked()).toEqual(['pay']);
    const box = (k: string) => row(k).querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    expect([row('staff').getAttribute('aria-checked'), box('staff').indeterminate, box('staff').hasAttribute('indeterminate')]).toEqual([
      'mixed',
      true,
      false,
    ]);
    expect(row('reports').getAttribute('aria-checked')).toBe('mixed');
    expect(row('pay').getAttribute('aria-checked')).toBe('true');
    expect(host.told).toEqual(['committed']);
    done();
  });

  it('a press on the box ticks; on the open mark opens; on the label is activated', async () => {
    const { fixture, host, row, done } = await render();
    row('sales').querySelector<HTMLElement>('[data-part="tree-check"]')!.click();
    await settle(fixture);
    expect(host.ticked()).toEqual(['sales']);
    row('staff').querySelector<HTMLElement>('[data-part="tree-toggle"]')!.click();
    await settle(fixture);
    expect(host.open()).toEqual(['reports', 'staff']);
    row('costs').querySelector<HTMLElement>('[data-part="tree-label"]')!.click();
    expect(host.activated).toEqual(['costs']);
    done();
  });

  it('says it is wrong only once its error shows: a person has been in it', async () => {
    const { fixture, host, tree, done } = await render();
    host.wrong.set(true);
    await settle(fixture);
    expect(tree.hasAttribute('aria-invalid'), 'nobody has been in it').toBe(false);
    host.visited.set(true);
    await settle(fixture);
    expect(tree.getAttribute('aria-invalid')).toBe('true');
    done();
  });

  it('a value the program set fires nothing, and draws its ticks', async () => {
    const { fixture, host, row, done } = await render();
    host.ticked.set(['reports']);
    await settle(fixture);
    expect(row('sales').getAttribute('aria-checked')).toBe('true');
    expect(host.told).toEqual([]);
    done();
  });

  it('past virtualAfter visible rows only a window is drawn; End reaches and draws the last node', async () => {
    const { fixture, host, tree, rows, active, done } = await render();
    host.nodes.set(MANY);
    host.open.set(MANY.map((group) => group.key));
    await settle(fixture);
    expect(rows().length, 'a window of the 1,000 rows').toBeLessThan(100);
    tree.focus();
    key(tree, 'End');
    await settle(fixture);
    const last = rows().at(-1)!;
    expect(last.getAttribute('data-key')).toBe('item-9-98');
    expect(active()).toBe(last.id);
    done();
  });

  it('a row the keys reach is scrolled into view once it is drawn, past the edge of the window too', async () => {
    const scrolled: (string | null)[] = [];
    const proto = Element.prototype as { scrollIntoView?: unknown };
    const own = proto.scrollIntoView;
    proto.scrollIntoView = function (this: Element) {
      scrolled.push(this.getAttribute('data-key'));
    };
    try {
      const { fixture, host, tree, done } = await render();
      host.nodes.set(MANY);
      host.open.set(MANY.map((group) => group.key));
      await settle(fixture);
      // The page draws the row by itself, in a later turn: nothing here draws it first.
      key(tree, 'End');
      await fixture.whenStable();
      key(tree, 'Home');
      await fixture.whenStable();
      expect(scrolled).toEqual(['item-9-98', 'group-0']);
      done();
    } finally {
      proto.scrollIntoView = own;
    }
  });

  it('a tree taller than its first window fills its height as it is first drawn', async () => {
    const height = vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(1600);
    try {
      const { fixture, host, rows, done } = await render();
      host.nodes.set(MANY);
      host.open.set(MANY.map((group) => group.key));
      await settle(fixture);
      expect(rows().length, 'fifty rows of 32 px fill 1,600 px').toBeGreaterThanOrEqual(50);
      done();
    } finally {
      height.mockRestore();
    }
  });

  it('opens and ticks 5,000 nodes in a few walks of them, never one walk for each', async () => {
    let read = 0;
    const count = 5000;
    const items: NasTreeNode[] = Array.from({ length: count }, (_, i) => ({
      key: `item-${i}`,
      label: `Item ${i}`,
      get children() {
        read += 1;
        return [];
      },
    }));
    const { fixture, host, tree, done } = await render();
    host.nodes.set([{ key: 'all', label: 'All', children: items }]);
    host.ticked.set(items.slice(1).map((item) => item.key));
    host.open.set([]);
    await settle(fixture);
    read = 0;
    host.open.set(['all']);
    await settle(fixture);
    expect(read / count, 'reads of each node to open the branch').toBeLessThan(20);
    expect(read, 'the subject is real: the nodes are read').toBeGreaterThan(0);
    read = 0;
    tree.focus();
    key(tree, 'Home');
    key(tree, 'ArrowDown');
    key(tree, ' ');
    await settle(fixture);
    expect(host.ticked(), 'the last one ticked: the branch is whole').toEqual(['all']);
    expect(read / count, 'reads of each node to tick one').toBeLessThan(20);
    done();
  });

  it('past fifty nodes a search box keeps the matches and the nodes above them, open', async () => {
    const { fixture, host, el, rows, done } = await render();
    host.nodes.set(MANY);
    await settle(fixture);
    const search = el.querySelector<HTMLInputElement>('[data-testid="access-search"]')!;
    search.value = 'item 3.42';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(rows().map((r) => r.getAttribute('data-key'))).toEqual(['group-3', 'item-3-42']);
    done();
  });
});

@Component({
  imports: [NasTree],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-tree
      label="Files"
      testId="files"
      [nodes]="nodes()"
      [checkable]="boxes()"
      [disabled]="off()"
      [nodeActions]="actions"
      [(expanded)]="open"
      [(value)]="ticked"
      (actionPicked)="picked.push($event.node.key + ':' + $event.action)"
      (activated)="activated.push($event.key)"
      (entered)="told.push('entered')"
      (left)="told.push('left')"
    />
    <button type="button" data-testid="elsewhere">Elsewhere</button>
  `,
})
class ActionsHost {
  readonly nodes = signal<readonly NasTreeNode[]>(TREE);
  readonly open = signal<readonly string[]>(['reports']);
  readonly ticked = signal<readonly string[]>([]);
  readonly boxes = signal(false);
  readonly off = signal(false);
  readonly picked: string[] = [];
  readonly activated: string[] = [];
  readonly told: string[] = [];
  /** Settings has no actions, and Reports cannot be deleted. */
  readonly actions = (node: NasTreeNode): readonly NasTreeAction[] =>
    node.key === 'settings'
      ? []
      : [
          { id: 'rename', label: 'Rename' },
          { id: 'delete', label: 'Delete', disabled: node.key === 'reports' },
        ];
}

describe("nas-tree: a node's actions", () => {
  const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const menu = () => by('files-actions-panel');
  /** A finger on a row, as a pointer event says it. */
  const finger = (target: HTMLElement, type: string, clientX: number) =>
    target.dispatchEvent(
      Object.assign(new MouseEvent(type, { bubbles: true, clientX, clientY: 10 }), { pointerType: 'touch', pointerId: 1 }),
    );
  const rightClick = (target: HTMLElement) => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 30, clientY: 20 });
    target.dispatchEvent(event);
    return event;
  };
  const render = async () => {
    const fixture = TestBed.createComponent(ActionsHost);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const tree = el.querySelector<HTMLElement>('[role="tree"]')!;
    const row = (k: string) => by(`files-node-${k}`)!;
    const more = (k: string) => by(`files-more-${k}`);
    const active = () => tree.getAttribute('aria-activedescendant');
    const done = () => {
      menu()?.remove();
      fixture.nativeElement.remove();
    };
    return { fixture, host: fixture.componentInstance, el, tree, row, more, active, done };
  };

  it('a tree whose items have actions is described by the key that opens them; a tree without is not', async () => {
    const { tree, done } = await render();
    const hint = document.getElementById(tree.getAttribute('aria-describedby') ?? '');
    expect(hint?.textContent).toBe("Shift+F10 opens an item's actions.");
    expect(hint?.classList.contains('sr-only'), 'heard, not seen').toBe(true);
    done();

    const plain = TestBed.createComponent(NasTree);
    plain.componentRef.setInput('nodes', TREE);
    document.body.appendChild(plain.nativeElement);
    await settle(plain);
    expect((plain.nativeElement as HTMLElement).querySelector('[role="tree"]')!.hasAttribute('aria-describedby')).toBe(false);
    plain.nativeElement.remove();
  });

  it("a node with actions has a button at the end of its row, the pointer's alone; a node with none has no button", async () => {
    const { row, more, done } = await render();
    const button = more('sales')!;
    expect([button.localName, button.getAttribute('type'), button.getAttribute('tabindex'), button.getAttribute('aria-hidden')]).toEqual([
      'button',
      'button',
      '-1',
      'true',
    ]);
    expect(row('sales').lastElementChild, 'at the end of its row').toBe(button);
    expect(more('settings'), 'no actions, no button').toBeNull();
    done();
  });

  it('a click on the button opens the menu, named after the node; a pick is told and focus is back on the tree, on that row', async () => {
    const { fixture, host, tree, row, more, active, done } = await render();
    more('sales')!.click();
    await settle(fixture);
    expect([menu()?.getAttribute('role'), menu()?.getAttribute('aria-label'), menu()?.getAttribute('data-part')]).toEqual([
      'menu',
      'Actions for Sales',
      'tree-actions-menu',
    ]);
    expect(['rename', 'delete'].map((id) => by(`files-actions-option-${id}`)?.textContent?.trim())).toEqual(['Rename', 'Delete']);
    expect(document.activeElement, 'the first action has focus').toBe(by('files-actions-option-rename'));
    by('files-actions-option-delete')!.click();
    await settle(fixture);
    expect(host.picked).toEqual(['sales:delete']);
    expect(host.activated, 'the row itself was not activated').toEqual([]);
    expect(menu(), 'the menu closed').toBeNull();
    expect(document.activeElement).toBe(tree);
    expect(active()).toBe(row('sales').id);
    done();
  });

  it('a second click on the button closes its menu, and so does a click on its row; focus is back on the tree', async () => {
    const { fixture, host, tree, row, more, done } = await render();
    more('costs')!.click();
    await settle(fixture);
    more('costs')!.click();
    await settle(fixture);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(tree);
    more('costs')!.click();
    await settle(fixture);
    row('costs').querySelector<HTMLElement>('[data-part="tree-label"]')!.click();
    await settle(fixture);
    expect(menu()).toBeNull();
    expect(host.activated).toEqual(['costs']);
    expect(host.picked).toEqual([]);
    done();
  });

  it('an action that cannot be used stays in the menu and a click on it does nothing; Escape closes and hands focus back', async () => {
    const { fixture, host, tree, more, done } = await render();
    more('reports')!.click();
    await settle(fixture);
    const off = by('files-actions-option-delete')!;
    expect(off.getAttribute('aria-disabled')).toBe('true');
    off.click();
    await settle(fixture);
    expect(host.picked).toEqual([]);
    expect(menu(), 'still open').not.toBeNull();
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(tree);
    done();
  });

  it("a right-click on a row opens its menu; on a row with no actions it leaves the browser's own", async () => {
    const { fixture, row, done } = await render();
    expect(rightClick(row('settings')).defaultPrevented, 'no actions').toBe(false);
    await settle(fixture);
    expect(menu()).toBeNull();
    expect(rightClick(row('costs').querySelector<HTMLElement>('[data-part="tree-label"]')!).defaultPrevented).toBe(true);
    await settle(fixture);
    expect(menu()?.getAttribute('aria-label')).toBe('Actions for Costs');
    done();
  });

  it('Shift+F10 and the context menu key open the menu of the row the keyboard is on', async () => {
    const { fixture, host, tree, row, active, done } = await render();
    tree.focus();
    key(tree, 'ArrowDown');
    key(tree, 'ArrowDown');
    await settle(fixture);
    expect(active()).toBe(row('costs').id);
    const f10 = new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true });
    tree.dispatchEvent(f10);
    await settle(fixture);
    expect(f10.defaultPrevented).toBe(true);
    expect(menu()?.getAttribute('aria-label')).toBe('Actions for Costs');
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(document.activeElement).toBe(tree);
    // The key's own event comes from the tree, where focus is, with no button of a mouse.
    const fromKey = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 0 });
    tree.dispatchEvent(fromKey);
    await settle(fixture);
    expect(fromKey.defaultPrevented).toBe(true);
    expect(menu()?.getAttribute('aria-label')).toBe('Actions for Costs');
    by('files-actions-option-rename')!.click();
    await settle(fixture);
    expect(host.picked).toEqual(['costs:rename']);
    done();
  });

  it('the keys of the tree are as they were: no key but Shift+F10 opens a menu, and F10 on a row with no actions is left alone', async () => {
    const { fixture, host, tree, done } = await render();
    tree.focus();
    key(tree, 'Enter');
    key(tree, 'End');
    await settle(fixture);
    expect(host.activated).toEqual(['reports']);
    expect(menu()).toBeNull();
    const f10 = new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true });
    tree.dispatchEvent(f10);
    await settle(fixture);
    expect([f10.defaultPrevented, menu()], 'Settings has no actions').toEqual([false, null]);
    done();
  });

  it('a finger that rests on a row opens its menu, and its lift is no press on the row; one that moves first opens none', async () => {
    const { fixture, host, row, done } = await render();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      finger(row('sales'), 'pointerdown', 10);
      finger(row('sales'), 'pointermove', 40);
      vi.advanceTimersByTime(600);
    } finally {
      vi.useRealTimers();
    }
    await settle(fixture);
    expect(menu(), 'a scroll').toBeNull();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      finger(row('sales'), 'pointerdown', 10);
      finger(row('sales'), 'pointerup', 10);
      vi.advanceTimersByTime(600);
    } finally {
      vi.useRealTimers();
    }
    await settle(fixture);
    expect(menu(), 'a tap').toBeNull();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      finger(row('sales'), 'pointerdown', 10);
      vi.advanceTimersByTime(600);
    } finally {
      vi.useRealTimers();
    }
    await settle(fixture);
    expect(menu()?.getAttribute('aria-label'), 'a rest').toBe('Actions for Sales');
    row('sales').querySelector<HTMLElement>('[data-part="tree-label"]')!.click();
    await settle(fixture);
    expect(host.activated, 'the lift activated nothing').toEqual([]);
    expect(menu(), 'and the menu stays').not.toBeNull();
    done();
  });

  it('a mouse that stays down on a row opens no menu', async () => {
    const { fixture, row, done } = await render();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      row('sales').dispatchEvent(
        Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientX: 10 }), { pointerType: 'mouse', pointerId: 1 }),
      );
      vi.advanceTimersByTime(600);
    } finally {
      vi.useRealTimers();
    }
    await settle(fixture);
    expect(menu()).toBeNull();
    done();
  });

  it('focus that goes into the menu has not left the tree; a press on another control has', async () => {
    const { fixture, host, tree, done } = await render();
    tree.focus();
    await settle(fixture);
    tree.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(menu()).not.toBeNull();
    key(document.activeElement!, 'Escape');
    await settle(fixture);
    expect(host.told, 'in and out of the menu').toEqual(['entered']);
    tree.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }));
    await settle(fixture);
    const elsewhere = by('elsewhere')!;
    elsewhere.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    elsewhere.focus();
    elsewhere.click();
    await settle(fixture);
    expect(menu(), 'a press outside closes it').toBeNull();
    expect(document.activeElement).toBe(elsewhere);
    expect(host.told).toEqual(['entered', 'left']);
    done();
  });

  it('with checkboxes the button ticks nothing, and a tree that is off shows no button and opens no menu', async () => {
    const { fixture, host, row, more, done } = await render();
    host.boxes.set(true);
    await settle(fixture);
    more('sales')!.click();
    await settle(fixture);
    expect(menu()).not.toBeNull();
    expect(host.ticked()).toEqual([]);
    key(document.activeElement!, 'Escape');
    host.off.set(true);
    await settle(fixture);
    expect(more('sales')).toBeNull();
    expect(rightClick(row('sales')).defaultPrevented).toBe(false);
    await settle(fixture);
    expect(menu()).toBeNull();
    done();
  });

  it('in a long tree the rows near the screen have their buttons, End reaches the last and its menu opens; a search keeps them', async () => {
    const { fixture, host, el, tree, more, active, done } = await render();
    host.nodes.set(MANY);
    host.open.set(MANY.map((group) => group.key));
    await settle(fixture);
    expect(el.querySelectorAll('[data-part="tree-actions"]').length, 'a button for each drawn row alone').toBeLessThan(100);
    tree.focus();
    key(tree, 'End');
    await settle(fixture);
    expect(active()).toBe(by('files-node-item-9-98')!.id);
    tree.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }));
    await settle(fixture);
    expect(menu()?.getAttribute('aria-label')).toBe('Actions for Item 9.98');
    by('files-actions-option-rename')!.click();
    await settle(fixture);
    expect(host.picked).toEqual(['item-9-98:rename']);
    const search = by('files-search') as HTMLInputElement;
    search.value = 'item 3.42';
    search.dispatchEvent(new Event('input'));
    await settle(fixture);
    more('item-3-42')!.click();
    await settle(fixture);
    expect(menu()?.getAttribute('aria-label')).toBe('Actions for Item 3.42');
    done();
  });
});

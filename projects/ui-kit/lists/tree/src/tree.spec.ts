import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasTree, type NasTreeNode } from './tree';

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

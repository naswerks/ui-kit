import { checkedState, checkedStates, toggleChecked } from './checks';
import type { NasTreeNode } from './tree';

const TREE: NasTreeNode[] = [
  {
    key: 'reports',
    label: 'Reports',
    children: [
      { key: 'sales', label: 'Sales' },
      { key: 'costs', label: 'Costs' },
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

/**
 * THE COVERING VALUE: a node whose whole branch is ticked is written as its own key alone, which covers a node added to that branch
 * later; unticking one node under it writes the keys of everything else in the branch instead.
 */
describe("the tree's ticked value, in covering form", () => {
  it("ticking every child of a node writes the node's key alone", () => {
    let value: string[] = [];
    for (const key of ['sales', 'costs', 'pay', 'leave']) value = toggleChecked(TREE, value, key);
    expect(value).toEqual(['reports']);
  });

  it('ticking a node takes its key in place of any key under it', () => {
    expect(toggleChecked(TREE, ['pay', 'sales'], 'staff')).toEqual(['sales', 'staff']);
  });

  it('a node added to a ticked branch later reads ticked: the branch key covers it', () => {
    const grown: NasTreeNode[] = [{ ...TREE[0]!, children: [...TREE[0]!.children!, { key: 'travel', label: 'Travel' }] }, TREE[1]!];
    expect(checkedState(grown, ['reports'], 'travel')).toBe('checked');
  });

  it("unticking one node under a ticked branch writes the keys of everything else in it, down the node's path", () => {
    expect(toggleChecked(TREE, ['reports'], 'pay')).toEqual(['sales', 'costs', 'leave']);
    expect(toggleChecked(TREE, ['reports'], 'sales')).toEqual(['costs', 'staff']);
  });

  it('a node reads partly ticked while something under it is, and ticked through a parent', () => {
    expect(checkedState(TREE, ['pay'], 'reports')).toBe('mixed');
    expect(checkedState(TREE, ['pay'], 'staff')).toBe('mixed');
    expect(checkedState(TREE, ['staff'], 'leave')).toBe('checked');
    expect(checkedState(TREE, ['staff'], 'settings')).toBe('unchecked');
  });

  it("every node's check, read in one walk, is the one each node reads alone", () => {
    const keys = ['reports', 'sales', 'costs', 'staff', 'pay', 'leave', 'settings'];
    for (const value of [[], ['reports'], ['staff'], ['pay'], ['pay', 'settings'], ['pay', 'leave'], ['not here']]) {
      const all = checkedStates(TREE, value);
      expect(Object.fromEntries(all), value.join(', ')).toEqual(
        Object.fromEntries(keys.map((key) => [key, checkedState(TREE, value, key)])),
      );
    }
  });

  it('keys the tree does not hold keep their place after its own, each once', () => {
    expect(toggleChecked(TREE, ['later', 'settings', 'soon'], 'pay')).toEqual(['pay', 'settings', 'later', 'soon']);
  });
});

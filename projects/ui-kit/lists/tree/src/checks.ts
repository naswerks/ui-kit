import type { NasTreeNode } from './tree';

/** Whether an item is checked, partly checked or not checked. */
export type NasCheckedState = 'checked' | 'mixed' | 'unchecked';

/** Each node's parent key, by key. */
export function parentsOf(nodes: readonly NasTreeNode[]): Map<string, string | null> {
  const parents = new Map<string, string | null>();
  const walk = (list: readonly NasTreeNode[], parent: string | null): void => {
    for (const node of list) {
      parents.set(node.key, parent);
      walk(node.children ?? [], node.key);
    }
  };
  walk(nodes, null);
  return parents;
}

/** Each node by its key. */
export function nodesByKey(nodes: readonly NasTreeNode[]): Map<string, NasTreeNode> {
  const byKey = new Map<string, NasTreeNode>();
  const walk = (list: readonly NasTreeNode[]): void => {
    for (const node of list) {
      byKey.set(node.key, node);
      walk(node.children ?? []);
    }
  };
  walk(nodes);
  return byKey;
}

// A node's check under a value in covering form: checked when it or a parent of it is in the value, partly when something under it
// is, and not otherwise. A node added under a checked parent later reads checked, since the parent's key stands for all it holds.
/** Returns `checked`, `mixed` or `unchecked` for an item. */
export function checkedState(nodes: readonly NasTreeNode[], value: readonly string[], key: string): NasCheckedState {
  const held = new Set(value);
  const parents = parentsOf(nodes);
  for (let at: string | null | undefined = key; at; at = parents.get(at)) if (held.has(at)) return 'checked';
  const node = nodesByKey(nodes).get(key);
  const under = (list: readonly NasTreeNode[]): boolean => list.some((child) => held.has(child.key) || under(child.children ?? []));
  return node && under(node.children ?? []) ? 'mixed' : 'unchecked';
}

/** Every node's check under a value in covering form, by key, from one walk of the tree. */
export function checkedStates(nodes: readonly NasTreeNode[], value: readonly string[]): Map<string, NasCheckedState> {
  const held = new Set(value);
  const states = new Map<string, NasCheckedState>();
  /** Writes the checks of a list; answers whether any key in it or under it is held. */
  const walk = (list: readonly NasTreeNode[], covered: boolean): boolean => {
    let some = false;
    for (const node of list) {
      const checked = covered || held.has(node.key);
      const under = walk(node.children ?? [], checked);
      states.set(node.key, checked ? 'checked' : under ? 'mixed' : 'unchecked');
      some ||= under || held.has(node.key);
    }
    return some;
  };
  walk(nodes, false);
  return states;
}

// The value after a person ticks or unticks one node, kept in covering form: a node whose every child is checked is written as its
// own key alone. Ticking a node takes its key in place of any key under it. Unticking a node covered by a parent's key replaces that
// key with the keys of everything beside the path down to the node.
/** Returns the new value after an item is checked or unchecked. */
export function toggleChecked(nodes: readonly NasTreeNode[], value: readonly string[], key: string): string[] {
  const parents = parentsOf(nodes);
  const byKey = nodesByKey(nodes);
  const held = new Set(value);
  const path: string[] = [];
  for (let at: string | null | undefined = key; at; at = parents.get(at)) path.unshift(at);
  const coverAt = path.findIndex((step) => held.has(step));
  if (coverAt >= 0) {
    // Untick: the covering key gives way to what lies beside the path from it down to the node.
    held.delete(path[coverAt]!);
    for (let i = coverAt; i < path.length - 1; i += 1) {
      for (const child of byKey.get(path[i]!)?.children ?? []) if (child.key !== path[i + 1]) held.add(child.key);
    }
    return order(nodes, held);
  }
  // Tick: the node's key stands for what it holds; then each parent whose children are all checked takes their place.
  const drop = (list: readonly NasTreeNode[]): void => {
    for (const child of list) {
      held.delete(child.key);
      drop(child.children ?? []);
    }
  };
  drop(byKey.get(key)?.children ?? []);
  held.add(key);
  for (let at = parents.get(key); at; at = parents.get(at)) {
    const children = byKey.get(at)?.children ?? [];
    if (children.length === 0 || !children.every((child) => held.has(child.key))) break;
    for (const child of children) held.delete(child.key);
    held.add(at);
  }
  return order(nodes, held);
}

/** The keys in the tree's own order, so a value reads the same however it was reached. */
function order(nodes: readonly NasTreeNode[], held: ReadonlySet<string>): string[] {
  const keys = new Set<string>();
  const walk = (list: readonly NasTreeNode[]): void => {
    for (const node of list) {
      if (held.has(node.key)) keys.add(node.key);
      walk(node.children ?? []);
    }
  };
  walk(nodes);
  // A key the tree does not hold (a node not loaded yet) stays where the value had it, after the tree's own.
  for (const key of held) keys.add(key);
  return [...keys];
}

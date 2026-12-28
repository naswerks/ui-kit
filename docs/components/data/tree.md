---
title: 'Tree'
description: 'A tree view with optional checkboxes and search.'
order: 12
keywords:
  - 'tree'
  - 'tree view'
  - 'hierarchy'
  - 'checkbox tree'
  - 'permissions'
  - 'folders'
api:
  - 'NasTree'
  - 'NasTreeNode'
  - 'NasCheckedState'
  - 'checkedState'
  - 'toggleChecked'
parts:
  - name: 'tree'
    desc: 'The tree.'
  - name: 'tree-node'
    desc: 'An item.'
  - name: 'tree-toggle'
    desc: 'The arrow that opens an item.'
  - name: 'tree-check'
    desc: 'The checkbox of an item.'
  - name: 'tree-label'
    desc: 'The label of an item.'
  - name: 'tree-search'
    desc: 'The search input.'
  - name: 'tree-scroll'
    desc: 'The scroll area.'
  - name: 'tree-spacer'
    desc: "The space for items that aren't drawn yet."
  - name: 'tree-empty'
    desc: 'The message when nothing matches the search.'
  - name: 'option-note'
    desc: 'The note at the end of an item.'
testIds:
  - name: '{id}'
    desc: 'The tree.'
  - name: '{id}-node-{key}'
    desc: 'An item.'
  - name: '{id}-search'
    desc: 'The search input.'
kind: 'part'
since: '0.4.0'
card:
  example: 'tree-permissions'
  scale: 0.6
---

## With checkboxes

Checking a parent checks everything inside it, also disabled items.

```example
tree-permissions
```

If everything in a branch is checked, the value only contains the branch's own key. Items you add to that branch later are then checked too.
To find out if one item is checked, call `checkedState(nodes, value, key)`.

## With search

This tree has a thousand files. Only the visible ones are drawn, so it stays fast.

```example
tree-folders
```

## Keyboard

| Key          | What it does                                   |
| ------------ | ---------------------------------------------- |
| Up and Down  | Move through the items.                        |
| Right        | Opens an item, or moves to its first child.    |
| Left         | Closes an item, or moves to its parent.        |
| Home and End | Move to the first or last item.                |
| A letter     | Jumps to the next item that starts with it.    |
| Space        | Checks or unchecks an item.                    |
| Enter        | Emits `activated`, for example to open a file. |

## Accessibility

It uses the `tree` and `treeitem` roles. Screen readers hear each item's level, position and whether it's open or partly checked.

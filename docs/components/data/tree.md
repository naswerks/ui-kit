---
title: 'Tree'
description: 'A tree view with optional checkboxes, search and a menu of actions on each item.'
order: 12
keywords:
  - 'tree'
  - 'tree view'
  - 'hierarchy'
  - 'checkbox tree'
  - 'permissions'
  - 'folders'
  - 'row actions'
  - 'context menu'
api:
  - 'NasTree'
  - 'NasTreeNode'
  - 'NasTreeAction'
  - 'NasTreeActionPicked'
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
  - name: 'tree-actions'
    desc: "The button that opens the menu of an item's actions."
  - name: 'tree-actions-menu'
    desc: "The menu of an item's actions."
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
  - name: '{id}-more-{key}'
    desc: "The button that opens the menu of an item's actions."
  - name: '{id}-actions'
    desc: "The menu of an item's actions. The menu is `{id}-actions-panel` and an action is `{id}-actions-option-{action id}`."
kind: 'part'
since: '0.4.0'
changed: '0.11.0'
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

## Actions on an item

Return an item's actions from `nodeActions`. An item with actions gets a button at the end of its row, which opens them in a menu.
`actionPicked` tells you which action the user chose, and for which item.

```example
tree-actions
```

Users can also right-click the row. On touch screens, they hold the row for a moment. An action with `disabled` stays in the menu and
can't be chosen. An item with no actions gets no button.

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
| Shift + F10  | Opens the menu of the item's actions.          |

## Accessibility

It uses the `tree` and `treeitem` roles. Screen readers hear each item's level, position and whether it's open or partly checked.

The menu of actions is named after its item, such as "Actions for Budget". The button on each row is for the mouse and for touch, so
it isn't a tab stop: Shift + F10 or the Menu key opens the same menu for the current item. Screen readers hear that key when the tree
takes focus. When the menu closes, focus returns to the tree. You can change the menu's name and that sentence with `words.tree`.

---
title: 'Menu'
description: 'A button that opens a list of actions, links or choices.'
order: 2
keywords:
  - 'menu'
  - 'actions'
  - 'kebab'
  - 'dropdown menu'
  - 'more'
api:
  - 'NasMenu'
  - 'NasMenuItem'
  - 'NasContextMenu'
parts:
  - name: 'menu-trigger'
    desc: 'The button.'
  - name: 'menu-list'
    desc: 'The menu.'
  - name: 'menu-submenu'
    desc: 'A submenu.'
  - name: 'menu-icon'
    desc: 'The icon of an item.'
  - name: 'menu-check'
    desc: 'The check next to a selected item.'
  - name: 'menu-group'
    desc: 'The items under one heading.'
  - name: 'menu-separator'
    desc: 'The line between two items.'
  - name: 'context-menu'
    desc: 'The menu a right-click opens.'
  - name: 'menu-label'
    desc: 'The text on the button.'
testIds:
  - name: '{id}'
    desc: 'The button.'
  - name: '{id}-panel'
    desc: 'The menu.'
  - name: '{id}-option-{item id}'
    desc: 'An item.'
  - name: '{id}-panel-{item id}'
    desc: 'A submenu.'
kind: 'part'
since: '0.1.0'
changed: '0.6.0'
card:
  example: 'menu-pill'
---

## Button

```example
menu-pill
```

## Three dots

Set `danger` on an item to show it in red.

```example
menu-icon
```

## Icons and submenus

```example
menu-submenus
```

## Choices and links

Items can also be checkboxes, radio buttons or links. For choices, set `mark` and `checked`, and update them when `picked` fires. For links, set
`route` for a page in your app or `href` for another site.

```example
menu-choices
```

## Right-click menu

Add `[nasContextMenu]` to any element to open the same items on a right-click. If the element can't get focus, add `tabindex="0"`, so keyboard
users can open the menu too.

```example
menu-context
```

## Keyboard

| Key            | What it does                                |
| -------------- | ------------------------------------------- |
| Enter or Space | Opens the menu, or picks an item.           |
| Up and Down    | Move through the items.                     |
| Right and Left | Open and close a submenu.                   |
| A letter       | Jumps to the next item that starts with it. |
| Escape         | Closes the menu, or only the open submenu.  |
| Shift + F10    | Opens a right-click menu.                   |

On a checkbox or radio item, Space changes it and keeps the menu open.

## Accessibility

It uses the `menu` and `menuitem` roles. Set `label` on a three-dot button, so screen readers can say what it's for.

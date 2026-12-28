---
title: 'Accessibility'
description: 'What the components handle for you, how they are tested, and what to check in your own app.'
order: 4
keywords:
  - 'accessibility'
  - 'a11y'
  - 'wcag'
  - 'aria'
  - 'screen reader'
  - 'keyboard'
  - 'focus'
  - 'high contrast'
  - 'reduced motion'
---

The components follow [WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/) level AA. They take care of keyboard support, focus, and
the roles and labels that screen readers use. Each component's page lists its keyboard shortcuts.

## Built in

- **Keyboard.** You can reach and use everything without a mouse. Escape closes the top dialog, menu or dropdown and returns focus to where
  you were.
- **No drag needed.** Everything you can drag also works with a click: a list item, a tab, a divider and a column's edge each open a
  menu that moves them.
- **Screen readers.** Components have the right roles, names and states, and announce changes such as toasts, errors and loading.
- **Contrast.** Colored text is adjusted so it stays readable. See [Colors](../customize/themes.md#colors).
- **High contrast.** Focus and selection stay visible in Windows high contrast mode.
- **Reduced motion.** Animations turn off when the user prefers reduced motion.
- **Touch.** With `touch.css`, controls are bigger on touch screens.
- **Time.** A toast with a button or a link stays until the user closes it.

## How it's tested

These tests run on every change:

- axe checks every component, with its menus and dialogs both open and closed, in four themes.
- Keyboard tests run in Chromium, Firefox and WebKit, the engine behind Safari.
- Touch tests run at phone size.
- Every component is checked in right-to-left layouts and in high contrast mode.

The tests don't run a screen reader, so try the important parts of your app with the ones your users have.

## In your app

- Give every control a visible label. [`nas-field`](../../components/forms/field.md) does this for you.
- Add an `aria-label` to buttons that only have an icon.
- Add `aria-hidden="true"` to icons that sit next to text.
- If your app has its own `<nav>`, give it a name. The app shell already uses "Menu" and "Main pages".
- Test your theme's contrast with [theme checks](../customize/themes.md#theme-checks), or with
  [`checkPlainTheme`](../customize/themes.md#check-your-theme) for a daisyUI theme.

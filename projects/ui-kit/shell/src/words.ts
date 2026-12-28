import type { NasWords } from '@naswerks/ui-kit/core';

/** What the shell, its top bar, its sidebar and its menus say. */
export const SHELL_WORDS: NasWords['shell'] = {
  skip: 'Skip to content',
  menu: 'Menu',
  pages: 'Main pages',
  collapse: 'Collapse the menu',
  expand: 'Expand the menu',
  pagesIn: (item) => `Pages in ${item}`,
  openMenu: 'Open menu',
  closeMenu: 'Close menu',
  darkScheme: 'Dark scheme',
};

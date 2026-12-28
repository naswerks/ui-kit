import type { TemplateRef } from '@angular/core';

// One item in a menu. It runs (the menu tells its `id`), opens a page (`route` or `href`, a real link), shows a choice (`mark` and
// `checked`) or opens a submenu (`items`). A `danger` item reads in the error color (it deletes, ends or revokes).
/** A menu item: an action, a link, a choice or a submenu. */
export interface NasMenuItem {
  readonly id: string;
  readonly label: string;
  /** Extra text at the end of the row. */
  readonly note?: string | null;
  readonly disabled?: boolean;
  readonly danger?: boolean;
  /** The name of an icon, or your own template. */
  readonly icon?: string | TemplateRef<unknown> | null;
  /** The heading above the item. Neighbors with the same group share one heading. */
  readonly group?: string | null;
  /** Adds a line after the item. */
  readonly separator?: boolean;
  /** A page in your app to link to. */
  readonly route?: string | null;
  /** Another site to link to. */
  readonly href?: string | null;
  /** Makes the item a checkbox or a radio button. Update `checked` yourself when `picked` fires. */
  readonly mark?: 'checkbox' | 'radio' | null;
  /** Whether the checkbox or radio button is on. */
  readonly checked?: boolean;
  /** The items of a submenu. */
  readonly items?: readonly NasMenuItem[];
}

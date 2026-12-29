import type { ConnectedPosition } from '@angular/cdk/overlay';

/** A small badge next to the label. */
export interface NasOptionBadge {
  readonly text: string;
  readonly tone?: 'primary' | 'neutral' | 'info' | 'success' | 'warning' | 'error' | null;
}

// One choice in a picker: the family's one option model (`nas-select`, `nas-multi-select`, `nas-combobox`, and the list panel
// they open). Options draw in the order given, under their `group` heading where one is set; consecutive options with the same
// group sit under one heading. A pick is found by its value's key (each picker's `key`), never by identity, so it survives a list
// fetched again. In the multi-select, a picked option that is disabled is locked, held for another reason: ticked, never toggled,
// its `disabledReason` on its chip and its row.
/** An option in a list. */
export interface NasOption<T = string> {
  readonly value: T;
  readonly label: string;
  /** The heading above the option. Neighbors with the same group share one heading. */
  readonly group?: string | null;
  /** Extra text at the end of the row. */
  readonly note?: string | null;
  /** A tooltip. */
  readonly title?: string | null;
  readonly badges?: readonly NasOptionBadge[];
  readonly disabled?: boolean;
  /** Why the option is disabled. */
  readonly disabledReason?: string | null;
}

/** The options under one heading. */
export interface NasOptionGroup<T> {
  readonly name: string | null;
  readonly options: readonly NasOption<T>[];
}

/** Folds rows into consecutive runs by `group`, keeping their order. */
export function runsByGroup<R extends { readonly group?: string | null }>(rows: readonly R[]): { name: string | null; rows: R[] }[] {
  const runs: { name: string | null; rows: R[] }[] = [];
  for (const row of rows) {
    const name = row.group ?? null;
    const last = runs[runs.length - 1];
    if (last && last.name === name) last.rows.push(row);
    else runs.push({ name, rows: [row] });
  }
  return runs;
}

/** Groups neighboring options with the same `group`. Sort your options by group first. */
export function groupOptions<T>(options: readonly NasOption<T>[]): NasOptionGroup<T>[] {
  return runsByGroup(options).map(({ name, rows }) => ({ name, options: rows }));
}

/** A badge's classes by its tone: whole literals, so the stylesheet build sees every one. */
const BADGE_CLASS: Readonly<Record<string, string>> = {
  primary: 'badge badge-xs badge-soft badge-primary',
  info: 'badge badge-xs badge-soft badge-info',
  success: 'badge badge-xs badge-soft badge-success',
  warning: 'badge badge-xs badge-soft badge-warning',
  error: 'badge badge-xs badge-soft badge-error',
};
/** The classes of a badge with no tone, or a neutral one. */
const PLAIN_BADGE_CLASS = 'badge badge-xs badge-outline';

/** Returns the classes for a badge. */
export function badgeClass(badge: NasOptionBadge): string {
  return (badge.tone ? BADGE_CLASS[badge.tone] : undefined) ?? PLAIN_BADGE_CLASS;
}

/** The size of a select, multi-select, combobox or menu. */
export type NasPickerSize = 'xs' | 'sm' | 'md';

/** The style: `field` for a form, or `pill` for a toolbar. */
export type NasPickerVariant = 'field' | 'pill';

/** Where the list opens. */
export type NasPickerPlacement = 'below' | 'above';

/** Returns a unique text for a value. */
export type NasPickerKey<T> = (value: T) => string;

/** The default key: the value as text. */
export const textKey = (value: unknown): string => String(value);

/** Whether options hold plain objects and only the default key to tell them by: each one's key is then the same text. */
export function sharesOneKey<T>(options: readonly NasOption<T>[], key: NasPickerKey<T>): boolean {
  return key === textKey && options.some((option) => String(option.value) === '[object Object]');
}

/** The id of a cut list's last line (`{id}-cut`): what its text box is described by while the list is cut. */
export const cutLineId = (listId: string): string => `${listId}-cut`;

/** The id of a list's line that says its options could not be loaded (`{id}-failed`): what the picker is described by meanwhile. */
export const failedLineId = (listId: string): string => `${listId}-failed`;

/** The id of a list's line that says it has nothing to choose (`{id}-empty`), where its opener is described by it. */
export const emptyLineId = (listId: string): string => `${listId}-empty`;

/** The id of a list's Retry row (`{id}-retry`), which asks again for options that could not be loaded. */
export const retryRowId = (listId: string): string => `${listId}-retry`;

/** The Retry row's key in the engine's value: one no option's key can be. */
export const RETRY_KEY = '\u0000retry';

/** Returns the ID of the extra option at the top. */
export const leadRowId = (listId: string): string => `${listId}-all`;

/** Returns the ID of an option. */
export const optionId = (listId: string, key: string): string => `${listId}-option-${key.replace(/\s/g, '_')}`;

/** A group's heading inside the panel. */
export const LIST_HEADING_CLASS = 'px-2 pt-2 pb-0.5 text-xs font-semibold text-base-content/70';

/**
 * One row of the panel (an option or a menu's item), written once: its layout, its tint where the pointer is, where the keyboard
 * is (`data-highlighted` on an option, focus on an item), and a row that cannot be used.
 */
export const LIST_ROW_CLASS =
  'flex w-full items-center gap-2 rounded-field px-2 py-1.5 text-start outline-none hover:bg-primary/10 focus:bg-primary/10 data-highlighted:bg-primary/10 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

/** A quiet line of the panel that is no row: nothing to choose, or how many the list left out. */
export const LIST_NOTE_CLASS = 'px-2 py-1.5 text-base-content/70';

const BELOW_START: ConnectedPosition = { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 4 };
const BELOW_END: ConnectedPosition = { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 };
const ABOVE_START: ConnectedPosition = { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -4 };
const ABOVE_END: ConnectedPosition = { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 };

/**
 * Where a panel opens: below the trigger from its start edge; with no room past its end, from its end edge; with no room below,
 * the same two above it. The first that fits wins, so a panel keeps its side before it flips.
 */
export const PANEL_BELOW_START: ConnectedPosition[] = [BELOW_START, BELOW_END, ABOVE_START, ABOVE_END];

/** The same, anchored at the trigger's end edge first (a menu at the end of a row or a header). */
export const PANEL_BELOW_END: ConnectedPosition[] = [BELOW_END, BELOW_START, ABOVE_END, ABOVE_START];

/** The same, opening upward first (a picker at the foot of the page). */
export const PANEL_ABOVE_START: ConnectedPosition[] = [ABOVE_START, ABOVE_END, BELOW_START, BELOW_END];

/** Upward, anchored at the trigger's end edge first. */
export const PANEL_ABOVE_END: ConnectedPosition[] = [ABOVE_END, ABOVE_START, BELOW_END, BELOW_START];

/** The positions for a side and an edge. */
export function panelPositions(placement: NasPickerPlacement, align: 'start' | 'end'): ConnectedPosition[] {
  if (placement === 'above') return align === 'end' ? PANEL_ABOVE_END : PANEL_ABOVE_START;
  return align === 'end' ? PANEL_BELOW_END : PANEL_BELOW_START;
}

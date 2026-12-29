/**
 * Driving an `nas-multi-select` from a spec. Its list opens in an overlay (the engine's popup, placed by the CDK), so it is in
 * the document only while open, found by the trigger's `aria-controls`; its ticks also show closed, as the trigger's chips. A
 * locked choice is a picked option that is disabled: ticked, never toggled.
 */

/** An option in the open list. Call `toggle` to select or clear it. */
export interface NasMultiSelectRow {
  readonly label: string;
  readonly ticked: boolean;
  /** Whether the option is locked. */
  readonly locked: boolean;
  /** Why the option is locked, or null. */
  readonly reason: string | null;
  readonly toggle: () => void;
}

const trigger = (scope: ParentNode) => {
  const button = scope.querySelector('[data-part="multi-select-trigger"]') as HTMLButtonElement | null;
  if (!button) throw new Error('no multi-select trigger in this scope');
  return button;
};

/** Returns the selected options shown on the multi-select inside `scope`. Empty if it shows a count. */
export function multiSelectChips(scope: ParentNode): string[] {
  return [...trigger(scope).querySelectorAll('.badge:not([data-part="multi-select-summary"])')].map(
    (chip) => chip.textContent?.trim() ?? '',
  );
}

/** Opens the multi-select inside `scope`. Wait for the page to update before you read its options. */
export function openMultiSelect(scope: ParentNode): void {
  const button = trigger(scope);
  if (button.getAttribute('aria-expanded') !== 'true') button.click();
}

/** Returns the options of the open multi-select inside `scope`, without "Select all". */
export function multiSelectRows(scope: ParentNode): NasMultiSelectRow[] {
  const id = trigger(scope).getAttribute('aria-controls');
  const list = id ? document.getElementById(id) : null;
  if (!list) throw new Error('this multi-select is not open: open it, then settle');
  return [...list.querySelectorAll('nas-option-row:not([data-part])')].map((row) => {
    const locked = row.getAttribute('aria-disabled') === 'true';
    return {
      label: row.querySelector('[data-part="option-label"]')?.textContent?.trim() ?? '',
      ticked: (row.querySelector('input[type="checkbox"]') as HTMLInputElement | null)?.checked ?? false,
      locked,
      reason: locked ? (row.querySelector('[data-part="option-note"]')?.textContent?.trim() ?? null) : null,
      toggle: () => (row as HTMLElement).click(),
    };
  });
}

/**
 * Clicks the remove button of the selected option with this label, on the multi-select inside `scope`. The multi-select needs
 * `removable`. Wait for the page to update before you read the result.
 */
export function removeFromMultiSelect(scope: ParentNode, label: string): void {
  const chip = [...trigger(scope).querySelectorAll('.badge:not([data-part="multi-select-summary"])')].find(
    (badge) => badge.textContent?.trim() === label,
  );
  const remove = chip?.querySelector<HTMLElement>('[data-part="multi-select-remove"]');
  if (!remove) throw new Error(`no remove button for "${label}" on this multi-select: it needs removable, and a locked option has none`);
  remove.click();
}

/** Opens the multi-select inside `scope` and selects or clears the option with this label. Wait for the page to update before you read the result. */
export async function toggleInMultiSelect(scope: ParentNode, label: string, settle: () => Promise<unknown>): Promise<void> {
  openMultiSelect(scope);
  await settle();
  const row = multiSelectRows(scope).find((r) => r.label === label);
  if (!row) throw new Error(`no row "${label}" in the open multi-select`);
  row.toggle();
}

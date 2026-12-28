import { getDebugNode, type DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';

/**
 * Driving an `nas-select` from a spec, as a person does: open the trigger, press a row. Its list opens in an overlay (the
 * engine's popup, placed by the CDK), so it is in the page only while open, found by the trigger's `aria-controls`; focus stays on
 * the trigger; what is picked shows closed, as the trigger's label.
 *
 * A spec about a page's own logic (which options a form offers, what a pick changes) reads the select's state instead,
 * `selectState`: the options with their values, the value, the picked label, disabled; it picks through the value door
 * (`NAS_VALUE_CONTROL`), the path a person's pick takes. The select's own spec proves the clicking.
 */

/** The state of a select. */
export interface NasSelectState {
  readonly options: readonly {
    readonly value: string;
    readonly label: string;
    readonly disabled: boolean;
    readonly note: string | null;
    /** Why a disabled option cannot be picked, as its row says. */
    readonly reason: string | null;
    /** The heading it sits under in the list, or null. */
    readonly group: string | null;
    /** The row's own hover, or null. */
    readonly title: string | null;
  }[];
  /** The value as text, or an empty text if nothing is selected. */
  readonly value: string;
  /** The label of the selected option, or an empty text. */
  readonly label: string;
  readonly disabled: boolean;
  /** Picks an option by its value or label. Wait for the page to update before you read the result. */
  readonly pick: (text: string) => boolean;
}

/** Returns the state of a `nas-select` in a fixture. */
export function selectState(root: DebugElement, selector: string, index = 0): NasSelectState {
  const found = root.queryAll(By.css(selector))[index];
  if (!found) throw new Error(`no element ${index} matches ${selector}`);
  return stateOf(found.injector.get(NasSelect) as NasSelect<unknown>);
}

/** Returns the state of a `nas-select` element. */
export function selectStateOf(element: Element | null | undefined): NasSelectState {
  const node = element ? getDebugNode(element) : null;
  if (!node) throw new Error('no nas-select element');
  return stateOf(node.injector.get(NasSelect) as NasSelect<unknown>);
}

function stateOf(select: NasSelect<unknown>): NasSelectState {
  const options = () => select.options() as readonly NasOption<unknown>[];
  // Live, like an HTMLSelectElement: each read answers the select as it is now.
  return {
    get options() {
      return options().map((o) => ({
        value: String(o.value ?? ''),
        label: o.label,
        disabled: !!o.disabled,
        note: o.note ?? null,
        reason: o.disabledReason ?? null,
        group: o.group ?? null,
        title: o.title ?? null,
      }));
    },
    get value() {
      const value = select.value();
      return value == null ? '' : String(value);
    },
    get label() {
      return select.fieldStatus().displayText;
    },
    get disabled() {
      return select.disabled();
    },
    pick: (text) => select.writeValueText(text),
  };
}

/** An option in the open list. Call `pick` to select it. */
export interface NasSelectRow {
  readonly label: string;
  readonly selected: boolean;
  readonly disabled: boolean;
  readonly pick: () => void;
}

const trigger = (scope: ParentNode) => {
  const button = scope.querySelector('[data-part="select-trigger"]') as HTMLButtonElement | null;
  if (!button) throw new Error('no select trigger in this scope');
  return button;
};

/** Returns the text the select shows. */
export function selectedLabel(scope: ParentNode): string {
  return trigger(scope).querySelector('[data-part="select-label"]')?.textContent?.trim() ?? '';
}

/** Opens the select inside `scope`. Wait for the page to update before you read its options. */
export function openSelect(scope: ParentNode): void {
  const button = trigger(scope);
  if (button.getAttribute('aria-expanded') !== 'true') button.click();
}

/** Returns the options of the open select inside `scope`. */
export function selectRows(scope: ParentNode): NasSelectRow[] {
  const id = trigger(scope).getAttribute('aria-controls');
  const list = id ? document.getElementById(id) : null;
  if (!list) throw new Error('this select is not open: open it, then settle');
  return [...list.querySelectorAll('nas-option-row:not([data-part])')].map((row) => ({
    label: row.querySelector('[data-part="option-label"]')?.textContent?.trim() ?? '',
    selected: row.getAttribute('aria-selected') === 'true',
    disabled: row.getAttribute('aria-disabled') === 'true',
    pick: () => (row as HTMLElement).click(),
  }));
}

/** Opens the select inside `scope` and picks the option with this label. Wait for the page to update before you read the result. */
export async function pickInSelect(scope: ParentNode, label: string, settle: () => Promise<unknown>): Promise<void> {
  openSelect(scope);
  await settle();
  const row = selectRows(scope).find((r) => r.label === label);
  if (!row) throw new Error(`no row "${label}" in the open select`);
  row.pick();
}

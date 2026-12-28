import { Directive, ElementRef, effect, inject, input } from '@angular/core';
import { addAriaIds, removeAriaIds } from '@naswerks/ui-kit/core';
import type { NasTabs } from './tabs';

/**
 * The element that shows the content of the open tab.
 *
 * The page keeps its own markup and
 * its own `@switch` inside it; the element sits wherever the page's layout puts it (beside the row, in a card under it, in another
 * pane), so the row is reached by a template reference (`#tabs`) or a `viewChild`.
 *
 *     <nas-tabs #tabs [tabs]="tabs()" [(active)]="tab" />
 *     <div [nasTabPanel]="tabs">@switch (tab()) { … }</div>
 *
 * With no row (`null`: a layout that draws none), it claims no role.
 */
@Directive({
  selector: '[nasTabPanel]',
  host: {
    '[attr.role]': 'nasTabPanel() ? "tabpanel" : null',
    '[attr.id]': 'nasTabPanel()?.panelId ?? null',
  },
})
export class NasTabPanel {
  /** The tabs this panel belongs to. */
  readonly nasTabPanel = input.required<NasTabs | null | undefined>();

  constructor() {
    const element = inject<ElementRef<Element>>(ElementRef).nativeElement;
    effect((onCleanup) => {
      const tabs = this.nasTabPanel();
      if (tabs) onCleanup(tabs.attachPanel());
    });
    // The open tab labels the panel: its id joins the panel's own labels, and leaves them when another tab opens.
    effect((onCleanup) => {
      const label = this.nasTabPanel()?.activeTabId() ?? null;
      if (!label) return;
      addAriaIds(element, 'aria-labelledby', [label]);
      onCleanup(() => removeAriaIds(element, 'aria-labelledby', [label]));
    });
  }
}

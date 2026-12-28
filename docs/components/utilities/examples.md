---
title: 'Examples'
kind: 'api'
description: 'The examples from these docs, for your own gallery or documentation.'
order: 6
keywords:
  - 'examples'
  - 'demo'
  - 'gallery'
  - 'documentation'
api:
  - 'NAS_EXAMPLES'
  - 'NasExample'
  - 'NasExampleEntry'
  - 'NasExamplePoster'
  - 'NasExampleAlertDetails'
  - 'NasExampleConfigFields'
  - 'NasExampleConfirmDelete'
  - 'NasExampleDialogRename'
  - 'NasExampleFieldStates'
  - 'NasExampleListFrameInvoices'
  - 'NasExampleMenuContext'
  - 'NasExampleSettingsFrameProfile'
  - 'NasExampleDetailsMenu'
  - 'NasExampleFollowLog'
  - 'NasExamplePopoverCard'
  - 'NasExampleSidePanelFilters'
  - 'NasExampleToastKinds'
  - 'NasExampleTooltipBadge'
  - 'NasExampleFooterLinks'
  - 'NasExampleLetterIcon'
  - 'NasExampleMobileMenuSheet'
  - 'NasExampleNavTreeForms'
  - 'NasExampleNavTreeGroups'
  - 'NasExampleNavbarSeams'
  - 'NasExampleShellFrame'
  - 'NasExampleSidebarFrame'
  - 'NasExampleThemeMenuRows'
  - 'NasExampleClickOutsidePanel'
  - 'NasExampleGlyphNames'
  - 'NasExampleThemeRegionDark'
  - 'NasExampleClassAlertStatuses'
  - 'NasExampleClassBadgeRoles'
  - 'NasExampleClassButtonRoles'
  - 'NasExampleClassCardTable'
  - 'NasExampleClassInputFamily'
  - 'NasExampleClassLinkRoles'
  - 'NasExampleClassModalSheet'
  - 'NasExampleClassTabRow'
  - 'NasExampleClassTableHeader'
  - 'NasExamplePageHeaderActions'
status: 'experimental'
since: '0.1.0'
---

> [!WARNING]
> These are only for documentation. Don't import them in your app.

## Show the examples

Import `styles/examples.css` after the kit's stylesheet. Some examples also list `providers`, which you pass in through an injector.

```ts
import { NgComponentOutlet } from '@angular/common';
import { Component } from '@angular/core';
import { NAS_EXAMPLES } from '@naswerks/ui-kit/examples';

@Component({
  selector: 'app-gallery',
  imports: [NgComponentOutlet],
  template: `
    @for (entry of entries; track entry.id) {
      <section>
        <h2>{{ entry.id }}</h2>
        @for (example of entry.examples; track example.id) {
          <h3>{{ example.caption }}</h3>
          <ng-container *ngComponentOutlet="example.component ?? entry.component; inputs: example.inputs ?? {}" />
        }
      </section>
    }
  `,
})
export class Gallery {
  protected readonly entries = NAS_EXAMPLES;
}
```

If your build doesn't use TypeScript, read `examples-manifest.json` from the package instead. It has the ID, name, caption, source code and HTML of
every example.

Each example has a `poster`, which is what to show before the example loads. It's either HTML that works without JavaScript or an empty space with
a fixed height.

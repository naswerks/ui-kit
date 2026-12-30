---
title: 'Check every page'
description: 'Open every page of your app at desktop and phone size, take a screenshot of each and catch common problems.'
order: 7
keywords:
  - 'playwright'
  - 'end to end'
  - 'screenshots'
  - 'mobile'
  - 'phone'
  - 'responsive'
  - 'smoke test'
  - 'coding agent'
  - 'MCP'
---

A short script can open every page of your app, at desktop and phone size, take a screenshot of each and catch common problems. It reads
your menu, so a page you add later is checked too. It's a small version of how we check our own apps.

Four things keep it short, and the kit gives you three of them:

- **The menu is data,** so the script can read the list of pages from it.
- **Every page scrolls in one place,** the content area of the [app shell](../../components/layout/app-shell.md), so one check fits them all.
- **Tables and page states say when they're loading,** so the script never waits for a fixed time.
- **Playwright can act as a phone,** with a touch screen.

Treat it as a starting point. Copy it, keep the checks you like and change the rest.

## Set it up

The script checks the app from [Scaffold your app](../get-started/scaffold.md). Install Playwright and its browser:

```sh
npm install -D @playwright/test
npx playwright install chromium
```

```ts title="playwright.config.ts"
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: { baseURL: 'http://localhost:4200' },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: { command: 'npm start', url: 'http://localhost:4200', reuseExistingServer: true },
});
```

`devices['Pixel 7']` is more than a narrow window. It has a touch screen, and the kit's touch styles, such as larger buttons and fields, only
apply on one.

Add `e2e/shots`, `test-results` and `playwright-report` to your `.gitignore`.

## List your pages

The menu gives you most of the list. Add the pages that aren't in it, and the states worth seeing, such as an empty table or an open dialog.

<!-- code
// in '../src/app/shell/menu'
import type { NasNavGroup } from '@naswerks/ui-kit/shell';
export declare const MENU: NasNavGroup[];
-->

```ts title="e2e/screens.ts"
import type { Page } from '@playwright/test';
import type { NasNavGroup, NasNavItem } from '@naswerks/ui-kit/shell';
import { MENU } from '../src/app/shell/menu';

/** A page, or a page in one of its states. */
export interface AppScreen {
  readonly name: string;
  readonly path: string;
  /** Runs before the page opens, for example to fake a response. */
  readonly before?: (page: Page) => Promise<unknown>;
  /** Runs once the page has loaded, for example to open a dialog. */
  readonly after?: (page: Page) => Promise<unknown>;
}

const menu: readonly NasNavGroup[] = MENU;

const routesOf = (item: NasNavItem): string[] => [...(item.route ? [item.route] : []), ...(item.children ?? []).flatMap(routesOf)];

const routes = new Set(menu.flatMap((group) => group.items.flatMap(routesOf)));

export const SCREENS: AppScreen[] = [
  // Every page in the menu.
  ...[...routes].map((path) => ({ name: path.slice(1).replaceAll('/', '-') || 'home', path })),
  // Pages that aren't in the menu.
  { name: 'sign-in', path: '/sign-in' },
  // Pages in a state worth seeing.
  {
    name: 'orders-empty',
    path: '/orders',
    before: (page) => page.route('**/api/orders*', (route) => route.fulfill({ json: { rows: [], total: 0 } })),
  },
  {
    name: 'orders-new',
    path: '/orders',
    after: (page) => page.getByRole('button', { name: 'New order' }).click(),
  },
];
```

`before` can fake a response, so you can see an empty table without an empty database.

## Check each page

A check is a function that returns a list of problems, so you can add your own. Start with these two:

```ts title="e2e/checks.ts"
import { expect, type Page } from '@playwright/test';

/** Waits until the page has something to show and nothing in it is still loading. */
export async function loaded(page: Page): Promise<void> {
  await expect(page.getByRole('main')).not.toBeEmpty();
  await expect(page.locator('[aria-busy="true"], [data-state="loading"]')).toHaveCount(0);
}

/** The page, or the shell's content area, is wider than the screen. */
export const sideways = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('[data-part="shell-content"]')]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => `scrolls sideways: ${el.scrollWidth} px of content in ${el.clientWidth} px`),
  );

/** iPhones zoom the whole page when a user taps a field with text under 16 px. */
export const smallFields = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('input:not([type=checkbox], [type=radio], [type=range]), select, textarea')]
      .filter((el) => el.checkVisibility() && parseFloat(getComputedStyle(el).fontSize) < 16)
      .map((el) => `text under 16 px: ${el.getAttribute('aria-label') ?? el.id}`),
  );
```

The test opens each page, waits until it has loaded, takes the screenshot and runs the checks:

<!-- code
// in './checks'
import type { Page } from '@playwright/test';
export declare function loaded(page: Page): Promise<void>;
export declare const sideways: (page: Page) => Promise<string[]>;
export declare const smallFields: (page: Page) => Promise<string[]>;
// in './screens'
import type { Page } from '@playwright/test';
export interface AppScreen {
  readonly name: string;
  readonly path: string;
  readonly before?: (page: Page) => Promise<unknown>;
  readonly after?: (page: Page) => Promise<unknown>;
}
export declare const SCREENS: AppScreen[];
-->

```ts title="e2e/app.spec.ts"
import { expect, test } from '@playwright/test';
import { loaded, sideways, smallFields } from './checks';
import { SCREENS } from './screens';

for (const screen of SCREENS) {
  test(screen.name, async ({ page, isMobile }, { project }) => {
    const problems: string[] = [];
    page.on('console', (message) => message.type() === 'error' && problems.push(`console: ${message.text()}`));
    page.on('pageerror', (error) => problems.push(`error: ${error.message}`));

    await screen.before?.(page);
    await page.goto(screen.path);
    await loaded(page);
    await screen.after?.(page);
    await page.screenshot({ path: `e2e/shots/${screen.name}.${project.name}.png`, animations: 'disabled' });

    const opened = new URL(page.url()).pathname;
    if (!opened.startsWith(screen.path)) problems.push(`opened ${opened} instead of ${screen.path}`);
    problems.push(...(await sideways(page)));
    if (isMobile) problems.push(...(await smallFields(page)));
    expect(problems).toEqual([]);
  });
}
```

The test also fails when a page logs an error, and when a menu item opens a different page because its route is missing.

Run them all, or one page at one size:

```sh
npx playwright test
npx playwright test --project=phone -g customers
```

Then look through `e2e/shots`. A check finds a page that is too wide. Only you can see that it looks wrong.

## More to check

Here are more checks we find useful. Pick the ones that fit your app.

| Check                                   | How                                                                                                                                                                             |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Low contrast and small buttons          | Run axe with `@axe-core/playwright`. Its `wcag22aa` tag turns on the check for buttons under 24 px that are too close together.                                                 |
| Controls that overlap                   | Compare the boxes of the visible buttons, links and fields. Two that overlap are a problem, unless one is inside the other.                                                     |
| Text that runs out of its table cell    | A `td` whose `scrollWidth` is more than its `clientWidth`, unless you cut the text off on purpose.                                                                              |
| A second scroll bar                     | With the app shell, `document.documentElement.scrollHeight` is never more than its `clientHeight`.                                                                              |
| Failed requests                         | Listen to `page.on('response')` and collect each status of 400 or more.                                                                                                         |
| A page that shows its error message     | Look for `[data-state="error"]` and `[data-state="denied"]`. A table or a page state has one.                                                                                   |
| Loading and error states                | In `before`, never fulfill the request, or return a 500. Then wait for that `data-state` instead of calling `loaded`. The browser logs an error for the 500, so allow it there. |
| Dark mode                               | A project with `colorScheme: 'dark'`.                                                                                                                                           |
| Other sizes                             | A project for each. We use a small phone at 360 × 740, a phone on its side at 844 × 390, and tablets at 768 × 1024 and 820 × 1180.                                              |
| What a screen reader gets               | `toMatchAriaSnapshot` compares the roles and names on a page with the ones you expect.                                                                                          |
| A page that looks different than before | `toHaveScreenshot` compares it with an earlier screenshot. Set `page.clock` first if the page shows dates.                                                                      |

When you add a check, break a page on purpose and watch it fail. A check that has never failed may be looking at nothing.

## Let your coding agent look too

A coding agent can open your app in a browser and check its own work. Add Playwright's MCP server to your agent's settings twice, once for each
size. The second one needs `--isolated` to run next to the first:

```json
{
  "mcpServers": {
    "playwright": { "command": "npx", "args": ["-y", "@playwright/mcp@latest"] },
    "playwright-phone": { "command": "npx", "args": ["-y", "@playwright/mcp@latest", "--mobile", "--isolated"] }
  }
}
```

The agent finds buttons and fields by role and name, as a screen reader does, so it needs no test IDs. Tell it how to work in your
`AGENTS.md` or `CLAUDE.md` file:

```md
After you change a page, open it in the browser at desktop and phone size.

- Use the accessibility snapshot to find things, and a screenshot to see how the page looks.
- After each step, read the console and the network requests.
- Wait for the text or the row you expect, not for a fixed time.
- The page scrolls inside the app shell, so a full-page screenshot shows only what's on screen. Scroll to an element before you take one.
- Run `npx playwright test` when you're done.
```

## Next steps

- [Testing](testing.md) lists what to look for in each component, and how to wait for data.
- [Accessibility](accessibility.md) says what the kit checks and what is left to your app.
- [Coding agents](../get-started/coding-agents.md) gives your agent the documentation of the version you installed.

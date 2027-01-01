# Changelog

Every change a host can see is listed here, under the version that ships it. Under `0.x`, a removed or changed name is a minor
release with a **Breaking** line, an addition is a minor release, and a fix is a patch.

## Unreleased

### Added

- **Dialog:** with `closeOnOutsideClick` off, a click outside the dialog leaves it open. Escape and the close button still close it.
- **Field:** `allErrors` shows every error of the control, each on its own line, instead of only the first.
- **Multi-select:** a selected value that is no longer an option now comes with a Fix button that opens the list, as in the select. It's
  `data-part="multi-select-fix"`, its test ID is `{id}-fix`, and its text is the select's `fix`.
- **Overlays from another library:** add `data-nas-overlay` to a list that another library draws at the end of the page. A click in it no
  longer closes the kit's popover it was opened from, and Escape goes to it first.

### Fixed

- **Side panel:** with `[modal]="false"` and `resizable`, a click in the menu of widths picks the width. It used to go through to the page.

## 0.14.0 — 2026-12-30

Six additions to the table, each a setting or a helper you add: totals for groups, a table's whole view as one value, a range in
a column's filter, columns sized to their content, columns pinned at the end, and groups read from a server. A table that uses
none of them is unchanged.

### Breaking

- **`NasTreeRow`:** `kind` gains `more`. A tree draws such a row only over a source with `childPageSize`. If you switch over the
  kind, add a case.
- **`NasSourceTreeRows`:** it gains `loadMore`. If you write your own, add it.
- **`NasWords`:** the `table` group gains `fit`. If you write the whole `NasWords` object, add it.
- **`NasBehavior`:** it gains `fitColumns`. If you write the whole object, add it.

### Added

- **Group totals:** `groupRows` takes `totals`, your own function of a group's rows. `totalsOf(key)` returns a group's totals and
  `total()` the whole list's. The function gets the group, so a list on a server can return what the server counted.
- **Table view:** `tableView(source)`, from `@naswerks/ui-kit/table/source`, is a table's sort, filter and page size with the
  widths, pins, order and hidden columns a user set, as one value. `value()` is the view to save and `set()` brings one back with
  one request. `storageKey` remembers it in the browser. It uses no store: save the value wherever your app keeps things.
- **Filter ranges:** a column's filter can be a range, `{ from, to }`, with either end left open. `nasColumnFilterBound` gives a
  control one end of it, the filter chips show it as `10 – 50`, and `offsetRows` and `cursorRows` send it as `gte` and `lte`.
  `matchColumnFilters` takes `columns`, a rule of your own for a column, and `value`, how a row's value is read.
- **Column resize:** every resizable column has Fit to content in its handle's menu, and a double-click on its edge does the same.
  `fit()` does it from your code, and `columnFitWidth(headerCell)` returns the width without changing anything.
  `nasColumnResizeFit` sizes a column to its content when its rows first draw, and `fitColumns` in `provideUiKit` does that for
  every resizable column of your app. Enter or Space on the handle opens its menu.
- **Column pin:** `nasColumnPin="end"` keeps a column at the end edge, for the last five columns. `[nasColumnPin]="null"` leaves a
  column unpinned, so users can pin and unpin one.
- **Groups from a server:** `childPageSize` on a table source loads a row's children that many at a time. `loadMoreChildren(key)`
  loads the next ones, and `childrenTailOf(key)` and `childrenTotalOf(key)` say whether the server holds more and how many it has.
  A tree over such a source has a `more` row under the loaded children, and `loadMore(key)` loads the next.

## 0.13.0 — 2026-12-30

A side panel users can resize, a table whose streams of updates cost by what they change, and two fixes: one for pages that save
as the user leaves a field, one for the phone's menu. Two new guides, Scaffold your app and Check every page.

### Breaking

- **`NasWords`:** it gains the `sidePanel` group (`resize`, `narrower`, `wider`). If you write the whole `NasWords` object, add it.

### Added

- **Side panel:** `resizable` lets users change the panel's width: by dragging its inner edge, with the arrow keys, or from a menu
  that a click on the edge, Enter or Space opens. `presets` adds widths with a name to that menu, `minWidth`, `maxWidth` and
  `resizeStep` set the limits and the step, `storageKey` remembers the width, and `(resized)` emits it. The handle is
  `data-part="side-panel-resize"`. A panel without `resizable` is unchanged.
- **Splitter:** Enter or Space on the divider opens its menu, so a size with a name can be picked from the keyboard.
- **Docs:** a Scaffold your app guide in Get started: the app shell on a route, the menu in a file of its own, adding a
  feature, an app without a footer or a sidebar, your own header, and replacing a layout an app already has.
- **Docs:** a Check every page guide: a Playwright script to copy that opens each page in your menu at desktop and phone size, takes
  a screenshot of it and catches common problems, with more checks to pick from and the setup for a coding agent.

### Changed

- **Table:** a stream of row updates costs by what it changes, and no longer by the length of the list. Rows put in with `setRow`
  or `setRows` no longer make the table source copy the whole list for the rows it draws, and the rows on screen are measured only
  when other rows are drawn. The checkbox that selects every row reads the rows' keys once, not the whole list at every change.
- **Table source:** in a list of 1,024 rows or more whose keys are whole numbers close together, such as ids, the first row put in
  finds its place sooner. A list with any other keys works as before.

### Fixed

- **Number box, money box and bullet list:** a value your code sets after the user typed is no longer reported as the user's
  change. `committed` fires as the user leaves only for a change of theirs that still stands. A change typed after your code set
  the value is compared with that value.
- **App shell:** on a phone, an app with a dock and no footer links or footer content no longer shows an empty strip at the foot
  of the menu.

## 0.12.1 — 2026-12-29

A correction of the Table performance guide's numbers. No component changes.

### Fixed

- **Docs:** the Table performance guide's measurements are taken again. The script that measured them made rows whose names and
  amounts repeated: a million rows held about 6,200 different values, which is an easier list to sort. Its rows now hold a
  million different values, and the guide shows the new numbers. The table's lead in sorting is about what it was.
- **Docs:** the guide's million-row example no longer shows the same rows several times.

## 0.12.0 — 2026-12-29

A faster table, measured: long lists, wide tables and many updates, each beside a leading enterprise data grid in a script you can
run. A list on a server can be scrolled anywhere, and a GraphQL field loads a table with one function.

### Breaking

- **`NasTableMode`:** it gains `blocks`. If you switch over the mode, add a case.

### Added

- **Table source:** `mode: 'blocks'` makes a table as long as the whole list from the first answer and loads rows as they come on
  screen, so users can scroll anywhere. `loadDelay` and `maxBlocks` tune it. `question()` and `setQuestion()` read and set the sort,
  the filter and the page size together, in one request. `setRows()` updates several rows. `placeCount()` and `rowAt()` read a place
  in the list.
- **GraphQL:** `offsetRows` and `cursorRows`, from `@naswerks/ui-kit/table/graphql`, return a `load` function for a GraphQL field
  paged with `skip` and `take` or with a cursor. You run the query with your own client.
- **Virtual columns:** `nasVirtualColumns`, from `@naswerks/ui-kit/table/virtual-columns`, draws only the columns on screen.
- **Virtual rows:** they take what `groupRows` returns, so a long grouped list draws only its rows on screen. They draw a placeholder
  row for a row that isn't loaded yet, and a list taller than a browser can draw.
- **Filters:** `matchColumnFilters` filters an array by the header filters.
- **Docs:** the Table performance guide has stress tests to run and the measured numbers. `bench/` in the repository holds the script.

### Changed

- **Virtual rows and virtual columns:** scrolling does less work. A scroll that stays within what is drawn draws nothing, and the next
  rows or columns are drawn further ahead in the direction of the scroll.
- **`localRows`:** sorting is faster, most of all with many rows. The order is the same.
- **Table source:** a very long list loads faster, and many calls of `setRow` in a row cost little more than one.

### Fixed

- **Combobox:** the fix in 0.11.0 holds for every combobox whose options arrive after the typing, also one whose `options` you set
  yourself. Its line said `suggest` alone.

## 0.11.0 — 2026-12-29

Small additions to components you already use, and recipes for what an app builds from them: a dialog that must be answered, actions on
a tree's items, a footer under a list, buttons in a side panel's header, and a way to move table rows without dragging.

### Breaking

- **`NasWords`:** the `tree` group gains `actions` and `actionsHint`. If you write the whole `NasWords` object, add them.

### Added

- **Dialog:** `[closable]="false"` makes a dialog that must be answered. Escape, a click outside and the close button don't close it, so
  only your own buttons do. The `[dialog-header-actions]` slot takes buttons in its header.
- **Confirmation:** `phraseAnyCase` accepts the typed phrase whatever its capitals.
- **Side panel:** the `[panel-header-actions]` slot takes buttons in its header, before the close button. `--nas-side-panel-width` gives
  it a width of your own, such as `40%`.
- **Tree:** `nodeActions` gives an item a menu of actions. A button at the end of its row opens it, and so do a right-click, Shift+F10
  or the Menu key, and a finger held on the row. `actionPicked` says which action was chosen. Screen readers hear which key opens it.
- **List frame:** the `[frame-footer]` slot stays in view under the list while it scrolls.
- **Editor frame:** the link of the section in view is marked with `aria-current`.
- **Combobox:** `noMatchText` shows a line when the text matches no suggestion. Without it the list closes, as before.
- **Number input and money input:** `refused` fires when a key is not taken and says why, so your page can show a message.
- **Bullet list:** `itemMaxLength` is the most characters one item takes. A longer paste is cut to fit.
- **The package:** `contracts/api.txt` lists every export with its inputs and outputs, and `contracts/hooks.txt` every `data-part`, data
  attribute, CSS variable and test ID suffix. Compare them between two versions to see what a release changed.
- **Guides:** Tables shows how to move rows from a menu on each row, and a menu in a column header. Recipes shows a page of links. Date
  and time shows a date with a time. Page layouts says where padding, background and width come from, how the back button finds its
  page, and how a wizard checks before it moves on. The Introduction says what the kit leaves to your app.

### Changed

- **Bullet list:** it's no longer marked experimental.
- **Tables guide:** the recipe for moving rows uses a menu on each row, with dragging as an extra. It showed dragging alone.

### Fixed

- **Dialog and side panel:** `lg` and `xl` are as wide as they should be in an app that doesn't use those width classes itself. Their
  classes were missing from the kit's class list.
- **Field:** read-only text keeps its line breaks.
- **Combobox:** with `suggest`, the list opens on the first answer. It waited for the next key.
- **Select and multi-select:** screen readers hear "No options" when the list is empty. The line sat inside a list with no option, which
  the accessibility checks refuse.
- **Select, multi-select and combobox:** an option's badge with the `success` tone has its color in an app that doesn't use that class
  itself.

## 0.10.0 — 2026-12-28

A number input, remove buttons on a multi-select's chips, and a click way for everything you can drag. A field's label can stand
beside its control, toasts can show in another corner, and a new guide shows how to match a design system.

### Breaking

- **`NasWords`:** it gains the `numberBox` group. The `reorder` group gains `moveUp`, `moveDown`, `moveToTop`, `moveToBottom`,
  `moveLeft`, `moveRight`, `moveToStart` and `moveToEnd`; `bulletList` gains `handle`; `multiSelect` gains `remove`; `splitter` gains
  `moveLeft`, `moveRight`, `moveUp` and `moveDown`; `table` gains `narrower` and `wider`. If you write the whole `NasWords` object, add
  them.
- **`NasBehavior`:** it gains `toastPosition`. If you write the whole object, add it.

### Added

- **Number input:** `nas-number-box`, from `@naswerks/ui-kit/forms/number-box`. It takes digits alone, held to `digits` and `decimals`
  as they are typed. The arrow keys change the number by `step`, Page Up and Page Down by ten steps, and Home and End go to `min` and
  `max`. `stepper` adds a button on each side, and `format` shows a unit or separators once the user leaves the input. It binds like
  the other form controls and works inside a field.
- **Multi-select:** `removable` adds a remove button to each selected option on the trigger. A click removes that option, and the
  list stays as it is, open or closed. A locked option has none.
- **Testing helpers:** `removeFromMultiSelect` clicks the remove button of a selected option.
- **Reorder list and bullet list:** a click on a handle opens a menu that moves the item up, down, to the top or to the bottom.
- **Reorder tabs:** a right-click on a tab, Shift+F10, or a finger held on it opens a menu that moves the tab left, right, to the start
  or to the end.
- **Splitter:** a click on the divider opens a menu that moves it a step at a time. `presets` adds sizes with a name to that menu,
  and `collapsed` hides one panel so the other fills the space.
- **Column resize:** a click on the handle opens a menu that makes the column narrower or wider.
- **Toast:** `provideUiKit({ behavior: { toastPosition } })` shows the toasts at the top or the bottom of the screen, at its start, its
  center or its end.
- **Field:** `orientation="horizontal"` puts the label beside the control, at the width of `--nas-field-label-width`. The field's box
  has `data-required`, `data-empty` and `data-invalid`, for your stylesheet.
- **Wizard frame:** the `[frame-moves]` slot takes your own footer in place of Back and Next, with `back()` and `next()` to move the steps.
- **Detail list and sidebar:** the list, its labels and values, and a sidebar group's name each have a `data-part`.
- **Theme checks:** `checkPlainTheme` reads a theme written with hex colors too. It read `oklch()` alone.
- **Guides:** "Your design system" shows where colors, shapes, sizes and your own rules go. Testing says what a test waits for while a
  table or a page loads, and Recipes shows a panel beside every page.

### Changed

- **Toast:** a toast with an `action`, a `link` or `press` stays until it's closed, as an error does. It closed after 5 seconds. Set
  `closeAfterMs` to close it after a time of your own.
- **Bullet list:** an item's handle is a button named "Move item 2". It was an element a screen reader skipped.
- **Splitter and column resize:** a click with no drag reports no new size. It reported the size that was already there.
- **Page layouts and leave guard:** they're no longer marked experimental.
- **Input:** the page's number input example is gone, and its section points to the Number input page. The `class-input-number`
  example leaves `@naswerks/ui-kit/examples`.

### Fixed

- **Field:** the loading placeholder is as tall as the control. It was 4 pixels tall.
- **A press beside an open list, menu or popover:** it closes that one alone, also right after another was closed the same way. A
  press about a second after the last could close the dialog around it too.

## 0.9.3 — 2026-12-28

### Fixed

- **App shell:** a link to a heading keeps the top bar in view. On a page with hidden text for screen readers, such as a copy
  button's, the jump scrolled the whole shell and pushed the bar off the screen.

## 0.9.2 — 2026-12-28

### Fixed

- **Dialog and record view:** closing takes one step. The box went on fading after its content was gone, so it emptied and shrank
  before it disappeared.
- **Sidebar:** the collapsed sidebar shows no scrollbar beside its icons. A long menu still scrolls.
- **The theme menu's page:** its example sits at the end of the row, as in a navbar, so the open menu is in view.
- **The pages:** a component's page no longer says the same line twice at the top, and its first section is called Usage.

## 0.9.1 — 2026-12-28

### Fixed

- **Money input:** an amount a person tabs into is replaced by what they type. The box changed its text just after it took focus,
  which dropped the selection the browser had made, so the first key was added to the end of the old amount.

## 0.9.0 — 2026-12-28

The first version on npm. Live examples in the Forms, Tables and Recipes guides, a bullet list whose bullet is an option, and two
fixes for screen readers.

### Breaking

- **`NasWords`:** the `reorder` group gains `tabInstructions`. If you write the whole `NasWords` object, add it.

### Added

- **Bullet list:** `bullets` shows a bullet before each item, and `handles` set to `false` hides the drag handles.
- **Guides:** the Forms, Tables and Recipes guides show fourteen of their code samples as live examples, each with a preview and its
  code. The examples are in `@naswerks/ui-kit/examples` under `guide-forms`, `guide-tables` and `guide-recipes`.

### Changed

- **Bullet list:** an item has no bullet before it unless you set `bullets`. It had one always.
- **The docs' menu:** Forms is the first group of the Components menu, before Actions.
- **The package is on npm.** `npm install @naswerks/ui-kit` needs no registry setting and no token, and each version carries a
  provenance statement that names the commit and the workflow run that built it.

### Fixed

- **Select, multi-select, combobox, menu and popover:** an open list or panel stays at its trigger when the page scrolls inside an
  element, such as the app shell's content area, and closes once the trigger has left the view. It followed the window's scrolling
  alone.
- **Bullet list:** the drag handle stands at the middle of its item's first line. It stood two pixels low.
- **Refinements:** a field in a join keeps both its edges. A button after it drew over the field's edge.
- **Refinements:** a label around a checkbox, a radio or a switch shows the pointer over its words too. The examples' labels are as
  wide as the box and its words, so the empty space beside them no longer toggles the box.
- **Input:** the number input's example draws its number in the middle, and its buttons leave the focus where it is.
- **Reorder tabs:** a screen reader hears how to move a tab. Each tab is described by "Alt+Shift+Left or Right moves the tab."
- **Date and time:** the page says a day of the calendar is a cell of the grid, which is what a screen reader is given. It said a
  button.

## 0.8.0 — 2026-12-27

A calendar, a table from an array, docs a coding agent can read from the package, and plainer default text.

### Breaking

- **`NasWords`** gains a `calendar` group (`previous`, `next`, `start`, `end`). If you write the whole `NasWords` object, add it.

### Added

- **Calendar:** `nas-calendar` picks a day and `nas-calendar-range` picks a start and an end, from `@naswerks/ui-kit/forms/calendar`. A
  calendar stays open on the page or sits in a popover. `min`, `max` and `dayDisabled` say which days can't be picked. Month and weekday
  names and the first day of the week follow the app's locale. Both work with signal forms, reactive forms and `ngModel`.
- **Tables:** `localRows` returns a `load` function for rows you already have. `tableSource({ load: localRows(rows) })` sorts, filters and
  pages an array.
- **Docs for coding agents:** the package's `docs` folder holds a finished page for every page of the docs, with the code of each example
  and the API of each component, and an index at `docs/llms.txt`. `skills/ui-kit/SKILL.md` is a skill in the Agent Skills format.
  [Coding agents](docs/guide/get-started/coding-agents.md) shows how to point an agent at them.
- **Pages** for Button, Input, Checkbox, radio and switch, Badge, Card, Stat and Accordion, each with live examples.
- **Thirteen examples:** a button group, a toggle button, a loading button, a number input, a password input, a one-time code, a slider, a
  segmented control, an accordion, a skeleton, breadcrumbs, a file input and a table from an array.

### Changed

- **Default text.** These defaults read differently. Text you set with `provideUiKit({ words })` is not affected. A test that reads a
  default needs the new text.

  | Where                           | Before                                       | Now                                            |
  | ------------------------------- | -------------------------------------------- | ---------------------------------------------- |
  | Confirmation, a failed action   | `It did not work:`                           | `Something went wrong:`                        |
  | Confirmation, loading           | `Loading what this needs`                    | `Loading…`                                     |
  | Dialog, waiting on a save       | `Working: it closes when the work is done`   | `Please wait. This closes when it's done.`     |
  | Editable title, a failed rename | `rename refused:`                            | `Could not rename:`                            |
  | Field, a wrong pattern          | `Not in the expected form`                   | `Invalid format`                               |
  | Field, any other error          | `Not valid`                                  | `Invalid value`                                |
  | Select and multi-select, empty  | `Nothing to choose`                          | `No options`                                   |
  | Select and multi-select, search | `Search the options`                         | `Search`                                       |
  | Select, a value that is gone    | `No longer an option`                        | `No longer available`                          |
  | Option list, too many to show   | `and 12 more — type more letters`            | `and 12 more. Keep typing to narrow the list.` |
  | Option list, a failed load      | `These options could not be loaded`          | `Could not load options`                       |
  | Table, a failed load            | `These rows could not be loaded`             | `Could not load rows`                          |
  | Table, a partly failed load     | `Not everything could be loaded`             | `Some rows could not be loaded`                |
  | Table, a failed next page       | `The next rows could not be loaded`          | `Could not load more rows`                     |
  | Table, no access                | `You are not allowed to see these rows`      | `You don't have access to these rows`          |
  | Page state, no access           | `You do not have access to this`             | `You don't have access to this page`           |
  | File upload, a wrong type       | `report.exe: not a type this takes`          | `report.exe: file type not allowed`            |
  | Steps, a later step             | `not yet`                                    | `upcoming`                                     |
  | Tabs, the scroll buttons        | `Scroll the tabs back`, `Scroll the tabs on` | `Previous tabs`, `Next tabs`                   |
  | Copy button, its name           | `copy branch`                                | `Copy branch`                                  |

- **The docs' addresses.** Component pages are grouped by purpose: Actions, Forms, Data display, Feedback, Overlays, Navigation, Layout and
  Utilities. "daisyUI classes" and "Native controls" are gone, and each of their sections is on the page of its control. Date range is
  now Date and time, File drop is File upload, Alert banner is Alert, and Loading spinner is Loading. Links to the old pages need their
  new address.
- **The package's folders.** The pages the documentation website compiles moved from the package's `docs` folder to its `pages` folder.
- **A page's card.** A component page names the example the website's card shows, in a `card` line of its frontmatter.

### Fixed

- **Combobox:** leaving the input no longer fires `committed` for a value your code set while the user was in it.

## 0.7.2 — 2026-12-24

The docs, checked line by line against the code, and one fix to the menu.

### Changed

- About 150 sentences in the docs and the API descriptions are corrected or say something that was missing. The ones to know:
  - **Field errors:** set `submitted` on a field with a reactive form too. `markAllAsTouched()` doesn't show the errors.
  - **Suggestions:** `suggest` is also called when the list opens. Pass its `AbortSignal` to `fetch` to cancel older requests.
  - **Reorder list:** with the keyboard, `items` changes at every step, so save when `moved` fires.
  - **`min` and `max`** on the money, date range and config fields don't show an error. Check them in your form.
  - **Tables:** `setRow` never adds a row, and `select(key)` switches a row on and off.
  - **Dock:** it needs `touch.css`, or it covers the bottom of the page.

### Fixed

- **Menu:** a collapsed group that holds the current page is open from the first moment, also on a page drawn on the server. It used to open
  after the router's first navigation.

## 0.7.1 — 2026-12-24

New documentation, from the first page to the last description, and three small fixes.

### Changed

- The docs are rewritten in plainer words. Every guide, component page and API description says what something is and how to use it.
- There are fewer pages: 12 guides instead of 31, and 54 component pages instead of 111. Related components share a page, such as everything for
  table columns. Links to the old pages need their new address.
- The same descriptions show up in your editor when you hover over an input, output or method.

### Fixed

- **Tabs on touch screens:** the two scroll buttons no longer show, so the tabs get the whole row. Users swipe instead.
- **Closed dialogs:** a closed `nas-dialog` or confirmation no longer adds an empty gap to the row or column it's in.
- **Page header:** long breadcrumbs next to a title wrap onto the next line instead of being squeezed into narrow columns.

## 0.7.0 — 2026-12-23

A long menu can be kept short: its groups may open and close, and wear an icon and a color. A menu that uses none of this is drawn as
before.

### Breaking

- `NasNavGroup` gains the optional `icon`, `tone` and `collapsible`. A host that only writes groups changes nothing.

### Added

- **Menu groups that open and close:** `collapsible` on a group of the menu makes its name a button. It is closed at first, open when the
  page is one of its rows, and opened by `openSections` like a section. The button is `data-part="nav-group-toggle"`, test id
  `{id}-group-{label}`.
- **An icon for a group:** `icon` puts it before the group's name (`data-part="nav-group-icon"`), and the group's rows stand beside a line.
  `tone`, a `NasNavTone`, colors both.
- `--nas-sidebar-width`: how wide the open sidebar is, 15rem unless you set it.
- `@naswerks/ui-kit/examples`: `NasExampleNavTreeGroups`.

## 0.6.0 — 2026-12-23

Every part read again against what people expect of a component library, and each of the kit's defects known today fixed. Names settle
too: one name for each idea, in American spelling before 1.0. The **Breaking** list says what to change.

### Breaking

#### Names and import paths

- A heading is `heading`: `title` on `nas-page-header`, `nas-empty-state` and `nas-modal-band` is renamed. An element's own `title` is the
  browser's tooltip again.
- What a part reports is its `kind`: `type` on `nas-alert-banner` and `tone` on `nas-progress` are renamed. `NasProgressTone` is
  `NasProgressKind`.
- American spelling, as Angular and CSS write it: `provideUiKit({ behavior })` and `NasBehavior`; a value kind's `color`;
  `gateColorBlind`, `plainThemeColors` and `NasPlainThemeColors`.
- A config field that is shown and never edited is `readonly`, as on every control. It was `readOnly`.
- `[frame-actions]` is the message frame's slot, as in every other frame. It was `[frame-action]`.
- `NasGlyphComponent` is `NasGlyphRegistration`.
- A gate's finding names its gate in words: `contrast`, `brand-apart`, `voice`, `status-apart`, `stylesheet`, `soft-edge` and `data-viz`,
  where it said `G1` to `G9`.
- `NAS_UI_KIT`'s `words` holds the words a host gave (`NasGivenWords`), since each part now holds its own. `provideUiKit({ words })` takes
  what it took.
- `NasWords` has no `menu`: no part said its one word.
- Out of the public API, where nothing but the kit read them: `mergeUiKit`, `textIsCut`, `configChoices`, `configValue`, `panelPositions`,
  `textKey`, `cutLineId`, `failedLineId`, `NasToastHostPort`, `NAS_TITLE_TEXT`, `NAS_FOLLOW_SLACK_PX`, `NAS_LONG_PRESS_MS`,
  `NAS_LONG_PRESS_CLICK_MS`, `NAS_LONG_PRESS_SLOP_PX`, `NAS_TOOLTIP_MARGIN_PX`, `NAS_RESIZE_STEP_PX`, `NAS_TABLE_SCROLL_GAP_PX`,
  `NAS_TABLE_SCROLL_MIN_PX`, `NAS_COARSE_POINTER_QUERY`, `NAS_SHORT_SCREEN_QUERY` and `NAS_MIN_WIDTH_QUERIES`.

#### Pickers and menus

- `NasMenuItem` gains `group`, `separator`, `route`, `href`, `mark` and `checked`, and its `icon` takes a template as well as a glyph's
  name (`string | TemplateRef<unknown> | null`). A host that reads an item's `icon` narrows it; one that only writes items changes
  nothing.
- `NasWords['list']` gains `loading`, `failed` and `retry`. A host that writes that group whole adds them; `provideUiKit` takes any part
  of it, as before.

#### Fields and forms

- `nas-file-drop`: `progress` takes a list, `{ file, value }` for each file being sent, in place of one number for the drop. Each file has a
  bar of its own, named by it. Pass `[{ file, value: percent }]` where you passed the percent, and `[]` where you passed `null`.
- A value control says `aria-invalid` and wears the error look only while its error is shown: read by a
  `nas-field`, while the field shows the error; read by none, once a person has left the control. A required control nobody has been in no longer looks wrong. If you set `invalid`
  yourself on a control no field reads, set `touched` too to show it at once.

#### Table

- `tableSource`: `pageSize` and `maxCount` are signals. Read them as `source.pageSize()` and `source.maxCount()`. Without the `maxCount`
  option, the most rows one request asks for follows the page size.
- `NasTreeRow` gains `children`, how an open row's children stand (`loading`, `ready`, `empty`, `error`, `denied`, or `null`). A page that
  builds a `NasTreeRow` of its own writes it.

#### Page parts, dialogs, toasts and lists

- `NasWords` gains `units` (`NasUnitWords`: the unit after every figure), `pageHeader.breadcrumbs`, `value.duration` and
  `table.keptFailed`: a host that writes a whole one, rather than the partial `provideUiKit()` takes, adds them.
- `NasValueContext` gains `units` and `duration`: a host that makes one itself, to call a kind's functions, adds them.
- `NasNumberFormat` is handed the places a figure asks for as its second argument. A function of the value alone still fits.
- `NasToast`'s `attach()` and `hold()` are out of the public API: `nas-toast-host` alone calls them.
- `ageOf()` answers null for a moment more than a minute ahead, where it said `0s ago`.
- The example `identity-band-empty` is `identity-band-order`, and `record-view-closed` draws a component of its own.

#### Shell, page frames and theme

- `nas-shell`'s page area has an id the kit makes, in place of `main-content`, so two shells on one page never share it. The skip
  link leads to it either way. A host whose own markup links to `#main-content` sets `contentId="main-content"`.

### Added

#### Names and import paths

- Each general part is an entry of its own, as each picker and table part was: `@naswerks/ui-kit/tabs`, `/dialog`, `/tooltip` and the rest,
  with what they share in `/core`. `@naswerks/ui-kit` names them all again, so your imports stay as they are, and a bundler now puts a part
  with the page that uses it, in place of all of them in the first load.
- An application loads the words of the parts it uses, in place of every word of the kit.
- The guide's **Words** page: every word the parts say, in English, as one object to copy and translate.

#### Pickers and menus

- **Search on the server** for the select and the multi-select: `suggest`, as on the combobox. The list asks as it opens and as a person
  types, aborts the ask before it, drops a late answer, and offers Retry when an ask fails. `pickedOptions` gives a stored value its
  words, and a pick keeps its words when a later search leaves it out.
- `loading` on the select and the multi-select: the list says the options are loading, and no value is called no longer an option.
- **Menu and right-click menu:** headings (`group`), rules (`separator`), real links (`route`, `href`), and checkbox and radio items
  (`mark`, `checked`). Space on a choice leaves the menu open.
- A menu item's icon may be a template.
- `nasPopoverPanelClass` adds classes to a popover's panel, which carries the `popover-panel` part.
- The combobox's `show()` and `close()`.
- `NasListPanel` and `NasOptionList` take `failed`; the panel emits `retry` and `ticked`.
- `NasSuggest` is exported by `@naswerks/ui-kit/forms/common` too, and takes the type of the options' values.

- `failed` and `retry` on the select, the multi-select and the combobox, for options the page loads itself: the list says they could not be
  loaded, with a Retry row, and while `failed` no value is called no longer an option.

#### Fields and forms

- `nas-field` around radio buttons is their group: `role="radiogroup"`, named by its label, described by its hint and its error, required
  and invalid as one.
- `nas-config-field`: `submitted` shows a required field's error after a submit; `minLength`, `maxLength` and `pattern` for a text field.
- `nas-date-range`: `label` names the range where no field frame does.
- `nas-bullet-list`: `maxLength`, the most items the form takes.
- `NasFieldControl` takes an optional `labelTarget()`, the list or the group its label names, and `NasFieldStatus` an optional `readonly`.
- `NasFileProgress`, one file's upload.
- The guide's field page shows the frame, checkboxes and radio buttons, a box with a prefix or a suffix, and how a submit goes to the first
  error.

- `NasFieldFrames`: a control of your own holds one as its `fieldFrames` and learns from it whether the field that reads it shows its error.

#### Table

- `tableSource`: `setPageSize(size)` changes how many rows a page holds, and asks once for the page that holds the first row on screen.
- `tableSource`: `start`, the place of the first row on screen in the whole list; `failed`, whether something could not be read.
- `tableSource`: `childrenStateOf(key)` and `childrenDeniedReasonOf(key)`, how a row's children stand and why they were refused.
- `tbody[nasTableState]`: a page, a refresh, a row or a row's children that could not be read are said in one row under the rows, which
  stay, with Retry (`data-part="table-kept-error"`, test id `{id}-kept`).
- `@naswerks/ui-kit/examples`: `NasExampleTreeRowsFolders`, folders whose files are read, none, not read the first time, and refused.
- `tr[nasTableRow]` works in a table with no source, for rows the page already holds: `<tr nasTableRow>`, with its `nasTableRowLink`.
- `@naswerks/ui-kit/examples`: `NasExampleTableRowPlain`, a row that opens in such a table.
- The Tables guide: recipes for "1–25 of 312" with a page-size select, for showing and hiding columns, and for exporting rows to CSV.

- `treeRows(...)` answers `rowsOf(rows)` too (`NasSourceTreeRows`): some of its top rows, each with its open children. A long tree goes in
  virtual rows with `tree.rowsOf(shown.rows())`.
- A page that draws every row of its list inside `tbody[nasVirtualRows]`, not the ones `shown.rows()` gives, gets an error in development.

#### Page parts, dialogs, toasts and lists

- Every figure a value kind or a formatter writes takes the page's number format, a percent, a size, a latency and a duration too, and
  its unit in the words `provideUiKit({ words: { units } })` gives. The formatters take both as arguments.
- `ageOf()` and the `date` and `day` kinds take milliseconds as well as an ISO string.
- An error with no message of its own has words for the kinds `parse` and `integer`.
- `nas-pagination` takes a `label`, which tells two pagers on one page apart.
- `nas-toast-host` takes a `testId`, written on its stack of toasts.
- `nas-modal-band` names the dialog it heads: its heading's id joins the `aria-labelledby` of the `<dialog>`, or of the element with a
  dialog's role, that it sits in, unless that dialog has a name of its own.
- The page header's trail is a navigation landmark named "Breadcrumb" (`words.pageHeader.breadcrumbs`), with `data-part="header-trail"`,
  and a last crumb that links nowhere is `aria-current="page"`.
- The guide's Recipes: your own component opened as a dialog from code, its answer a promise.
- The Record view and Identity band examples show the part.

- `nas-steps`: `orientation="responsive"` puts the steps down the page below `md` and across it from `md`, by classes alone, so a page
  drawn on a server is right on a phone. `'horizontal'` stays the default.

#### Shell, page frames and theme

- `NAS_STORAGE_PREFIX` (`@naswerks/ui-kit/theme`): what the browser's storage puts before each key the theme and the shell keep, none
  by default. Applications on one origin each give their own (`'atlas:'`), and none reads another's theme or sidebar.
- `first-paint.js` reads two attributes of its script element: `data-prefix`, the same prefix, and `data-themes`, the ids of the
  application's themes. A saved theme that is not among them is no choice. Its hash changes; the Support page carries the new one.
- `NasStorage` may have `watch(key, changed)`, which says when another tab changed a key. The browser's own storage has it.
- `testId` on `nas-shell`, `nas-sidebar`, `nas-navbar`, `nas-nav-tree`, `nas-mobile-menu`, `nas-footer` and `nas-theme-menu`. Each
  part's page names its pieces' ids.
- `injectLeaveGuard(unsaved, { testId })` (`NasLeaveGuardOptions`): the question's test id, `leave` by default.
- `nas-shell` takes `contentId`, the id of the page's area.
- `nas-nav-tree` says `railSectionPressed`: a section with no page of its own was pressed on the icon rail.
- The report frame's and the editor frame's row of body and side column carries `data-part="frame-columns"`.

- `first-paint.js`: `data-themes` takes a theme's schemes after its id and a colon, `nas-night:dark` or `nas-soft:light,dark`, for a
  theme without all three. The file's hash changes; the Support page has the new one.

#### Package

- The package installs on Angular 22 from 22.2 (it asked for 22.3), Tailwind 4 from 4.1 (4.3.5) and any daisyUI 5 (5.8.3). A fresh
  application on the lowest of each installs, builds and renders on a server on every pull request.
- The package ships its source maps, so a debugger shows each part's own source.

#### Documentation

- The guide's **Which part do I use?**: every common name for a piece of a screen, and the part, the daisyUI class or the browser element
  that does the job, or why there is none.
- The guide's **Small controls**, each whole and ready to copy: a segmented control, a toggle button, a busy button, a password a person can
  check, a one-time code, a number box, a command palette and a calendar in a popover.
- The guide's **Translate the kit**: one language, a switch while the application runs, and right to left.
- Pages on the versions a release supports and for how long, on how the kit compares with Angular Material, PrimeNG and spartan, and on every
  import path with what it adds to a first load.
- A page for daisyUI's checkbox, radio button, toggle and stat, each with an example.
- Questions have an issue form of their own.
- Every slot, `data-part` and test id on a part's page says what it is, and the docs check refuses one that does not.

### Changed

#### Pickers and menus

- A `nasAutoClose` menu and the theme menu hear of their `open` attribute a microtask after it is set: a test that sets `open` by hand
  awaits something before it presses.

#### Page parts, dialogs, toasts and lists

- The example theme (`nas-example`) sets `--radius-selector: 0.25rem`: its checkboxes were circles and read as radio buttons. Its badges,
  chips and toggles have the same corners. A theme of your own on the engine keeps the engine's `1rem`; the Themes page shows how to set
  yours.

#### Documentation

- A page says `experimental` where the names of its part are likely to change. No page says `stable` or `preview` any more, in a page's
  `status` or in its words. Experimental now: the page frames, the config field, the bullet list and its HTML helpers, the list panel, the
  leave guard, the formatters, the record grid helpers, click outside, the engine's arithmetic, `rankDataViz` and the examples.
- The README opens with what the kit is, a picture, the install line and a select. The table of themes with faint text, the first paint and the
  list of import paths are in the guide.
- The guide's page "The kit's line" is "What the kit does, and what it does not".
- The pages are in plainer English, and many headings with them, so a link to a heading of a guide page may need its new name.
- The table of import paths and sizes is in groups, each with its sum, and measures the dialog, the side panel, the confirmation, follow
  bottom and click outside too.
- The guide's Workspace tabs: a person who stays on a page with unsaved work keeps that page's tab open.
- The Pagination example shows page 5 of 10, so its gaps are on the screen.

### Fixed

#### Pickers and menus

- The multi-select keeps a stored value it has no option for: it shows on the trigger with a mark, a tick elsewhere never drops it, and
  its row clears it.
- A combobox `suggest` that fails says so in the list, with Retry, instead of looking like an empty list.
- A value is called no longer an option only once the options are here. While they load, or before there are any, a select shows the
  value's key, and `staleLabel` waits for the options; `pickedOptions` gives the value its words meanwhile.
- A stored value no longer offered shows in a field's preview and read-only text. A read-only or disabled select offers no Fix.
- The select, the multi-select and the combobox say `aria-invalid`, and wear the error look, only while the error shows.
- A read-only select or multi-select no longer says it is open when it is pressed.
- In Safari, a press on a select's or a multi-select's trigger gives it focus, so the arrows work in the list it opens.
- A letter in a menu moves to the next item that starts with it.
- Enter that ends an input method's composition picks nothing, and the arrows and Escape of a composition leave the combobox's list alone.
- A multi-select pick that a search hid is heard as picked when its row comes back, and one press clears it.
- On macOS and Linux a right-click menu stays open as the mouse button is let go.
- A picker whose options hold objects and that has no `[key]` says so in the console in development: every option had the same key, so any
  pick took the first.
- A right-click on a host inside another host opens the inner menu alone.
- On a touch screen a list with a search box opens without raising the keyboard. A search never narrows the list, and the box never
  widens it.
- Arrow Up in the combobox goes to the last row when a row that takes the typed text is shown too.
- A key held down since it opened a menu runs nothing in it.
- The testing drivers' `multiSelectChips` leaves out the count, and `multiSelectRows` the "Select all" row. `selectState`'s label is what
  the trigger shows.
- Keys that come faster than the page draws act on the rows for the text in the box, in the select, the multi-select and the combobox:
  typing, an arrow and Enter in one go never pick a row of the text before, and Enter right after Escape opens the list again. While
  the answer for a text is on its way from `suggest`, the arrows and Enter take none of the earlier rows.
- In Firefox, a letter typed right after another into a list's search box is no longer lost as the list changes under the box.

- One Escape closes one thing and one press outside reaches one, the newest that is open, whatever it is open over: a dialog, a dialog
  opened over a dialog, a side panel, a record view, a popover, a menu held open, a `nasAutoClose` menu, the theme menu, or a dialog of
  the page's own. A confirmation asked from a popover or a menu takes both, and what it was asked from stays.
- A press on a dialog's backdrop while a list, a menu or a popover is open in it closes that alone; the next press closes the dialog.
- An Escape held down closes one thing. A busy dialog keeps the Escape, wherever focus is, and what is open in it still closes.
- An Escape the kit uses goes no further, so a listener on the page does not act on it too; one the page has used closes nothing of the
  kit's. An Escape that ends an input method's composition closes nothing, a tooltip among it.
- A press on a toast or a tooltip closes nothing, and neither does one that begins in a panel and ends outside it.
- Focus that a press outside leaves nowhere goes back to the button that opened the list, the menu or the popover. The combobox's text box
  is left, since focus there raises a phone's keyboard.
- A long press that shows a control's tooltip opens no right-click menu around it.

#### Fields and forms

- `nas-field`: Clear is not offered on a read-only box.
- `nas-field`: a preview follows a value that loads after it, under signal forms and with no form.
- `nas-field`: a preview prints a ticked radio button's or checkbox's words, and a password as dots.
- `nas-field`: the label names a tree, a bullet list and a date range as a whole; before, it named none of them.
- A form's reset takes a control's error away. Under a reactive form or `[(ngModel)]` it stayed on screen.
- `nas-money-box`: an amount stored with more digits than the box takes can be edited; every keystroke was refused.
- `nas-money-box`: a paste may be grouped (`1,234.50`, or as the locale writes it) and carry a currency sign.
- `nas-money-box`: a value the program sets shows at once while a person is in the box.
- `nas-date-range`: a date retyped part by part is no longer wiped, and a half-typed date is an error the form hears, never an empty end.
- `nas-config-field`: a number the field cannot take stays in the box as an error the form hears; it was dropped with no word.
- `nas-file-drop`: a file let go on a disabled area no longer opens over the page, and `accept="*/*"` takes every file.
- `nasGrow`: a text area with `rows="6"` opens at six rows, and a changed `nasGrow` or `rows` moves its heights.
- A box with a prefix, a suffix or a button (`class="input"` around the input) wears the error look of the input inside it.
- The bullet list and the money box no longer report a change the program made as the person's when they leave.
- `nas-bullet-list`: an item's `id` stays with it as it moves or as others are removed, so what points at it still does. Its test id is
  its place's, `{id}-item-{n}`, as before.

- A field decides about the error look of the one control it reads. The second control in a field, a control inside a component of yours in
  a field, and a control in a bullet list's slot each show their own.
- `nasFieldInput`: a native input that no field reads says `aria-invalid` once a person has left it wrong.
- `nas-date-range` with `time`: a preview writes the hours its boxes show, whatever time zone the application writes its dates in. The
  kit's `dateTime` and `day` formats, and `nas-value`, keep the hours of any time written with no zone.
- `nas-field` on a page rendered on a server: the label, the hint and the error are tied to the control in the page the server sends. They
  were tied only once the page had hydrated.

#### Table

- A page asked for while a refresh or a new sort was on its way is no longer replaced by the late answer.
- A last page whose rows are gone gives way to the last page there is, in place of an empty table.
- `saving()` given work that throws before it starts, and a `load` that throws at once, no longer leave the table waiting for ever.
- In append mode a removed row no longer makes the next page skip one, a refresh while the next page is on its way or has failed leaves
  its row working, and a refresh of a table without virtual rows reads every page.
- In append mode the next page is no longer asked for while a new sort or filter is on its way, or has failed over rows it kept, which
  mixed the rows of two questions.
- A new sort, a new filter and a refresh read an open row's children again, in either mode. A row that is gone has its children read no
  more, and a child that is removed no longer lowers the list's total.
- `retry()` asks only for what is still not read: not a page that failed before another was shown, and now a row and a row's children too.
- Removing the only row leaves an empty list, and removing the last one on a page shows the page before.
- `refresh()` during the first load, a new sort or filter, or a page turn waits for it to land, then runs once.
- A locked row is never picked, at any depth of a tree: not by its own box, by the header's, or by "all matching". A picked row that
  becomes locked leaves the selection, and does not come back when it is unlocked. `selectedCount` says so.
- "All matching" keeps the rest picked when the header's box is pressed again, and counts right after an unticked row is removed. A
  child row that is left out no longer lowers the count, which is of the list's own rows.
- A row's children that are refused no longer read as an empty list.
- A row with more children than `maxCount` shows them all. They are asked for `maxCount` at a time.
- A table in a scroller of the page's own keeps its virtual rows in view and no longer loads every page at once.
- Infinite scroll asks for nothing while its table is not shown, and goes on when it is shown again.
- Printing a table with virtual rows prints every row it holds in an application without zone.js.
- Shift and Space on a sortable header adds its column in Firefox.
- A column filter no longer asks again as it loses focus, which sent the list back to its first page.
- After Clear all on the filter chips, or the last chip removed, focus stays where the chips were. After a state row's Retry it stays at
  the state rows.
- The state rows and the virtual rows' spacers span the columns there are after one is shown or hidden.

- A press on words in a dialog or a popover drawn inside a table row no longer opens the row.
- An old value no longer comes back. Of two answers about a row, the one asked for later stands, whether it is a page, a refresh, one row,
  a row's children, a save's answer put in with `setRow`, or a removal. What came late then shows without what is older in it, and the
  list is read once more after it. Nothing on its way is given up for a save, so saves that follow one another never keep a list from
  loading.
- A removed row stays gone: the only row of a list too, with a refresh on its way. It lowers the total once, however often and by whom the
  list is told. In append mode a row that somebody else removed no longer costs another row its place.
- In pages mode, a row removed from a page that another follows makes room for the next one: the page is read once more.
- An empty list stays empty while it is read again, in place of its placeholders.
- `pause()` holds a refresh that is on its way too.
- A column's resize handle follows its column's words, its label and its limits as they change, and its `aria-valuenow` the column's width.
- A pinned column stays beside the one before it when that one is resized, hidden or shown.
- In virtual rows, the row that has the focus stays drawn, in its own place, however far the list is scrolled. In Firefox and Safari a
  control that was scrolled away lost its text without a word, and a source paused for it was never resumed.
- In virtual rows, an open row's children count in its height, so the rows after it no longer jump as it leaves the screen.
- In virtual rows, a row opened deep in a long list stays where it is on the screen. A row not measured yet counts as the middle one of
  those measured, not as their mean, and that height stays as it is while such rows stand above the window.
- A list that is refreshed faster than it loads still changes, its open rows' children too. A refresh on its way is let land, then the
  list is read once more for all the calls that came meanwhile.
- A save started before `reset()` puts nothing into the list opened after it.
- The Tables guide's cell editing sends a row's next save after the one before it has answered.

#### Page parts, dialogs, toasts and lists

- A `date` or `day` of text that names no moment threw, and left the parts drawn after it blank. Text a kind cannot read shows as it is
  written.
- A `count` of `NaN` or `Infinity` read "null". A number that is none is absent: the dash, in `nas-value` and in `nas-detail-list`, which
  draws empty text as the dash too.
- `nas-value` measured an age from when it was first drawn, so a new value hours later read "0s ago". It is measured as the value
  arrives, and again as the pointer or focus comes to it.
- A `day` compared years in the browser's time zone, whatever the configured one, and read a day with no time in UTC: west of it,
  `2027-01-01` lost its year. A day with no time is that day in every time zone.
- A figure is rounded before its unit is chosen: never `1024 KiB`, `1000 ms` or `60.0s`. The number format takes a `min` past its own
  most places, where it threw.
- A `nas-editable-title` whose name changed while a save was out, and was then refused, kept its field open, and leaving it saved the
  draft onto the new record. It closes. An Enter or Escape that ends an input method's composition no longer saves or cancels.
- A crumb's route keeps its query and fragment: `/orders?status=open` linked to `/orders%3Fstatus%3Dopen`.
- `title` written as an attribute on `nas-value` no longer leaves a native tooltip over the whole part, as it did on the parts whose title
  is `heading` now.
- `nas-dialog`, `nas-side-panel` and `nas-record-view` closed and shown again at once read as closed while they were open. Each says
  `closed`, then `opened`, and `open()` is what is on the screen.
- `nas-record-view`'s backdrop is no Tab stop and no third Close, and the view carries its own live region.
- Escape in a dialog open over a side panel beside the page closed the panel and left the dialog.
- An open tooltip closed on any scroll on the page, and a long press ended on one. Only a scroll that moves its host does so now. Words
  that change while the bubble is open change in it.
- A tooltip opened by itself when a dialog opened on its host, and when a dialog closed and handed focus back to it. Focus opens a
  bubble only when a key that moves focus put it there: Tab, the arrows, Home, End, the page keys. A test that focuses a host from code
  presses the key first.
- A tooltip on a router's link took the link for plain text on a touch screen, since the address is written after the tooltip is made: a
  tap opened the words and went nowhere. It asks what its host is as it is pressed.
- A tooltip whose words are its host's `aria-label` said them twice, as the name and as the description.
- Two toasts shown together: only the last was read aloud. Both are. Words said as a dialog closes are said on the page.
- A toast with focus closed under it once the pointer left, once the window lost focus, or once `replace()` put another in its place.
- A second `nas-toast-host` that left the page silenced the first.
- `nas-tabs` with an `active` no tab has opened no tab. It opens the first.
- `nas-tabs` left its open tab half out of view when a count arrived later and widened the row. The open tab is kept whole in view as
  it opens and as the row or its tabs change size, unless a person has scrolled the row since.
- `nasFollowBottom` could stop by itself: a scroll the browser made as a row grew read as the reader leaving. A reader leaves by
  scrolling up past the slack, and nothing else turns following off. A list replaced by one short enough to show whole is followed
  again, where a reader at its very top never was.
- `nas-loading-spinner` was seldom heard: its status arrived already filled, and busy. The status is on the page before its word is, a
  sibling of the spinner's box, which keeps `aria-busy` and the test id and is no `status` now. Not loading, the element is
  `display: contents` in place of `hidden`.
- A swipe that started on a tab of a `nasReorderTabs` row dragged the tab and stopped the page from scrolling. On a touch screen a
  finger rests on a tab a moment before it drags it.
- `nas-tree` with checkboxes walked the whole tree once for each open row, and once more for each ticked key. It walks it once.
- `nas-tree` shows its focus ring, which its own classes hid, and is `aria-invalid` only while its error shows.
- A `nas-tree` taller than 24rem that draws a window of its rows was blank at its foot until it was scrolled.
- `nas-avatar` shows the initials when a server-rendered picture failed before the page's script ran.
- A site banner sits on the stacking scale at `--nas-z-menu`, where it sat under the dock.
- The guide's Workspace tabs recipe left a person on the page of a tab they had closed. The code of the Recipes, Workspace tabs, toast,
  confirmation, floating and ARIA id pages builds as you copy it.
- `nas-pagination` hid a single page behind "...": page 1 of 4 read `1 2 ... 4`. A gap stands for two pages or more.

- In Safari, a dialog, a side panel, a record view and a confirmation opened with focus still on the page behind them. Focus is inside as
  each opens: on the control marked `autofocus`, or else on the first one, as in Chrome and Firefox. A page's own `<dialog class="modal">`
  has the same trouble; the Modal page says what to do.
- `nas-tree` past `virtualAfter`, in Firefox: End, or a letter, could leave the keyboard's row below the edge of the screen. The row is
  scrolled into view once it is drawn.
- `nas-wizard-frame` scrolled its steps sideways on a phone. They go down the page below `md`, and its body keeps its whole height there, so
  the page scrolls and not the body.
- `nas-tabs` with `wrap` could leave its open tab out of view on a phone, where `touch.css` keeps a row of tabs on one line. It is kept
  whole in view there too, as it opens, as a count arrives and as the row changes size.

- A tooltip in a side panel beside the page closed as the pointer moved onto it.
- A press that a right-click menu on the same element takes shows no tooltip beside the menu.
- In Safari, a side panel beside the page takes focus as it opens too, as in Chrome and Firefox, so Escape closes it.

- Examples on a phone: words printed over each other in the row that opens and in the column resize; the menu tree and the dashboard were
  taller than the height the manifest declares for them, and so, by less, were the page header, the bullet lists and the reorder list.

#### Shell, page frames and theme

- The sidebar's icon rail: every row has a name, its label with its count, and shows it on a tooltip. A link there had neither.
- On the icon rail, pressing a section with no page of its own showed nothing, and its pages could not be reached. The sidebar opens
  at its full width, to stay, with the section open and the focus on it.
- A dock item for `/` was current on every page. It is current on `/` alone.
- In the shell, back and forward opened a page at its top. They return to where it was left, a page still loading as it grows, and a
  new page opens at its top. A page scrolls inside the shell, where neither the browser's nor the router's scroll restoration
  reaches. `scroll: 'manual'` on a navigation leaves it alone.
- A page in the shell, or in a page frame, prints whole. Only its first screen printed. The sidebar, the dock and the skip link are
  left out.
- The theme menu closed in Safari before a press on a theme or a scheme landed, so nothing was picked. Escape closes it there after
  a press too.
- A theme or a scheme picked in one tab shows in the application's other tabs, on the signal state and on NGXS.
- `first-paint.js`: a saved theme that is not JSON cost the saved scheme too.
- A theme that renders in one of Light and Dark (`modes`) draws in it on every system. With no scheme chosen, the page drew the
  system's. A theme with no Dark keeps to the first scheme it has, where it drew a Dark it does not have.
- A region on an engine theme took the optional seeds (`soft`, `dl`, `on`) of the page's theme where its own left them out. Its
  colors are its own theme's.
- A region whose theme lacks the page's scheme draws the scheme its theme renders for it: a soft theme is Dark on a Darker page.
- `touch.css`: the controls inside a region on a theme of its own are the touch size too, and daisyUI's tabs that hold their panels
  (`tab-content`) draw the panel under the row on a phone, not beside it.
- `refinements.css`: a button inside a `role="group"` or `role="radiogroup"` that says its state (`aria-pressed`, `aria-checked`,
  `aria-current`) looks as it does without saying it. daisyUI darkened it.
- Windows high contrast: the option, the menu item and the tree's row the keyboard is on, and a column's and a splitter's handle, are
  outlined. Each was marked by a tint, which high contrast takes away. The splitter's line shows.
- The report frame and the editor frame on a phone: a side column taller than the screen left the body no height. The body keeps at
  least half, and the two scroll as one.
- `runGates` with a stylesheet: a theme that lacks Light or Dark no longer fails on a first paint it does not draw, and an `@import`
  or a `@plugin` line before a rule no longer hides the rule.
- A server render of `nas-dashboard-frame` at its default `cardWidth` writes no style attribute. The Support page names the parts
  that write one, and what a strict `style-src` does with it.
- On a phone the shell's dock and a pager on the same page were both named "Pages", so a screen reader could not tell them apart. The dock
  is "Main pages" (`words.shell.pages`).

- `first-paint.js` wrote a saved scheme over a theme that does not have it: with Light saved, a theme with Dark alone was light until the
  application started. The first frame has the scheme the application then shows. A `data-scheme` the page came with stays with its
  theme, and goes when a saved theme takes that theme's place.
- On a phone, a page from a server gave most parts another id in the browser than on the server, since the shell's menu is drawn there
  first. Each dialog was then named by its neighbor's heading as well as its own. A part keeps the id the server gave it, whatever the
  browser draws before it, and a component of your own that asks `NasIds` for one in a field does too.

#### Package

- `rxjs` (`^7.4.0`) and `@angular/platform-browser` are declared as peers. The kit imported both and named neither, so a strict
  installer could refuse them. An Angular application already has both.
- Each module named a source map the package did not hold.
- The Install page names `ts-morph`, which NGXS's storage plugin asks for as a peer of its own.
- The package's page on the registry has its home, its place for issues and the Node versions it runs on, and says in plain words what
  the package is.

## 0.5.3 — 2026-12-23

### Fixed

- `nasTooltip` around a control took the control's press on a touch screen: a tap opened the words over the dialog the button had just
  opened, and Enter or Space never reached the button. A tap, a key and a held finger on a control inside the host are the control's
  now, as they are when the tooltip sits on the control itself: the tap presses it, and a finger held still shows the words.

## 0.5.2 — 2026-12-23

### Fixed

- `injectLeaveGuard` asks on a reactive form and on `[(ngModel)]`: the browser's unload and the route's move call `unsaved` each
  time they ask, where they read a signal that only a signal form kept current.
- Right to left, `nas-tabs`' scroll arrows pointed back toward the row's start: the glyph turns itself over there, and the tabs turned
  it again. Each arrow points the way it scrolls.
- The `tree-rows-groups` example's chevron pointed up on an open group right to left. It turns the other way there, as the nav
  tree's does, and points down.
- On a phone, a toast drew under the shell's dock. The toast stack sits on the stacking scale at `--nas-z-menu`, above the dock, and
  while a dock is on the page below `md` it sits clear of the dock's height.
- `nas-tabs`' scroll buttons glided the row under `prefers-reduced-motion: reduce`. There the row moves at once.
- Three pages said more than the kit does. The select's Keyboard section: Tab closes the list and moves on, where Escape keeps focus
  on the trigger. Quick start: each form part has an entry of its own, not each part. Versioning: the hooks golden reads a
  `data-part` written as a literal, not one bound by an expression.

## 0.5.1 — 2026-12-22

### Fixed

- 34 component pages whose parts are in daily use still read `preview`, though 0.5.0 counted them among its 56 `stable` pages.
  They read `stable` now.

## 0.5.0 — 2026-12-22

### Added

- `@naswerks/ui-kit/examples`: an example for the click-outside directive (`NasExampleClickOutsidePanel`), the glyphs
  (`NasExampleGlyphNames`), a theme region (`NasExampleThemeRegionDark`) and the page header's acts behind More
  (`NasExamplePageHeaderActions`).
- `@naswerks/ui-kit/examples`: an example for each daisyUI class page, drawn with the kit's sheets: `NasExampleClassAlertStatuses`,
  `NasExampleClassBadgeRoles`, `NasExampleClassButtonRoles`, `NasExampleClassCardTable`, `NasExampleClassInputFamily`,
  `NasExampleClassLinkRoles`, `NasExampleClassModalSheet`, `NasExampleClassTabRow` and `NasExampleClassTableHeader`.
- The guide's Quick start, Accessibility, FAQ, and What daisyUI and the browser give.

### Changed

- Every component page of the documentation reads in one order: its notes, then its examples, then Keyboard and Accessibility.
- A page's `status` is `stable` once an application in daily use is built on its part, and 56 pages now are.

### Fixed

- The shell's top bar is the page's banner landmark (`<header>`), so on a phone the application's mark and name sit inside a
  landmark. Nothing it draws changes.
- The code of five examples builds as you copy it. `sidebar-frame` holds its letter icon, and `select-field`, `tabs-lift`,
  `steps-approval` and `steps-wizard` keep the words a part takes from a union (`as const`).

## 0.4.1 — 2026-12-22

### Fixed

- The examples' manifest carries each example's declared poster: `markup`, `rest` with the example it names, or `frame` with its
  height. A build that reads no TypeScript draws each preview as the example asks.
- Every poster drawn from markup is markup a page can draw with script off. The examples whose rendered markup holds a `style`
  attribute declare a frame: `bullet-list-steps`, `bullet-list-notes`, `tree-permissions`, `reorder-list-columns`, `grow-notes`,
  `theme-menu-rows`, `dashboard-frame-today`, `column-pin-wide`, `tree-rows-groups` and `columns-readings`. So do the examples that
  link through the router: `page-header-breadcrumbs`, `page-header-md`, `nav-tree-forms` and `report-frame-sales`. `footer-links`
  links to fragments.
- Every frame fits its example at a documentation column's width: `tree-folders` is 23.5rem and `navbar-seams` 5rem.

## 0.4.0 — 2026-12-22

### Breaking

- The detail tabs are the kit's in-page tabs, renamed: `nas-detail-tabs` is `nas-tabs`, `NasDetailTabs` is `NasTabs`, `NasDetailTab`
  is `NasTab` and `NasDetailTabsVariant` is `NasTabsVariant`. `[nasTabPanel]` keeps its name and takes a `NasTabs`. Their examples are
  `tabs-border` and `tabs-lift`, and their page is Tabs.
- `NasWords` gains `combobox` (`loading`, `useTyped`), `tabs`, `steps`, `splitter`, `fileDrop`, `dateRange`, `bulletList`, `tree`,
  `reorder`, `editorFrame`, `wizardFrame` and `leave`, and
  `multiSelect` gains `empty`,
  `search`, `selectAll` and `selected`: a host that writes a whole one, rather than the partial `provideUiKit()` takes, adds them.
- `NasBehaviour` gains `suggestDelayMs`: a host that writes a whole one adds it.
- `NasFormats` gains `money`, an amount with its places: a host that writes a whole one adds it.
- `NasGlyphName` gains `grip` and `upload`: a host that switches over the names, or registers every one, adds them.

### Changed

- A row of tabs that holds more than its place shows scrolls along itself, with a button at each end, where the `border` look wrapped
  onto a second line. `wrap` keeps the wrap; a row that holds every tab draws as before, with no button.

### Added

- `@naswerks/ui-kit`, the tabs: a slot beside each tab (`ng-template[nasTabEnd]`, `NasTabEnd`) for a host's mark such as a close
  mark. Their scroll buttons, and `wrap` for a row that wraps onto more lines in place of scrolling.
- `@naswerks/ui-kit`: `nas-steps` (`NasSteps`, `NasStep`, `NasStepState`), where a person is in a sequence. Each step is done,
  current, not yet, blocked or failed with its reason, and never pressable.
- `@naswerks/ui-kit`: `nas-avatar` (`NasAvatar`), a picture or the initials; `nas-progress` (`NasProgress`, `NasProgressTone`), a
  named progress bar; `textarea[nasGrow]` (`NasGrow`), a text area that grows to a number of rows.
- `@naswerks/ui-kit`: `nas-splitter` (`NasSplitter`), two panes and a separator moved by a drag or the keys. Each pane's least size
  is held, and the share is kept under a storage key.
- `@naswerks/ui-kit`: `nas-file-drop` (`NasFileDrop`, `NasFileRefusal`), an area with a button in it. It checks each file's type,
  size and count before the host sends it, with an error per file.
- `@naswerks/ui-kit/forms/date-range` (new): `nas-date-range` (`NasDateRange`, `NasDateRangeValue`, `NasDateRangePreset`), a range on
  two of the browser's own date boxes, From and To. Either end may be open, with an optional time, `min` and `max`, and presets as
  buttons. A To before its From is flagged on To.
- `@naswerks/ui-kit/forms/money-box` (new): `nas-money-box` (`NasMoneyBox`), an amount whose value is a number. It is typed as a
  plain number and shown in the host's format once left (`format`, or `formats.money`), its digits held before and after the point.
- `@naswerks/ui-kit/forms/bullet-list` (new): `nas-bullet-list` (`NasBulletList`), a list of short texts edited one box per item,
  exactly as typed. Enter splits, Backspace removes an empty item, and a drag or Alt with an arrow moves one, its place said aloud. A
  paste of list items or lines becomes items. `ng-template[nasBulletSlot]` (`NasBulletSlot`) sits beside the current item.
  `listToHtml` and `htmlToList` turn a list into HTML of list items and back, escaped one way and parsed inert the other.
- `@naswerks/ui-kit/lists/tree` (new): `nas-tree` (`NasTree`, `NasTreeNode`), a tree of nodes that open and close. Its checkboxes'
  value is in covering form: a branch ticked whole is its own key, and a branch ticked in part reads partly ticked. It has a search, a
  window of rows past `virtualAfter`, and the tree view's keys. `checkedState`, `toggleChecked` and `NasCheckedState` give its rule to
  a host's code. It imports neither the CDK nor `@angular/aria`.
- `@naswerks/ui-kit/lists/reorder` (new): `nas-reorder-list` (`NasReorderList`, `ng-template[nasReorderItem]`, `NasReordered`), a list
  put in order by a drag on a handle or by the keys, each step said aloud. `nas-tabs[nasReorderTabs]` (`NasReorderTabs`,
  `NasTabMoved`) does the same for a row of tabs, dragged by each tab's `data-part="tab"`.
- `@naswerks/ui-kit/layouts`: `nas-report-frame` (`NasReportFrame`), `nas-editor-frame` (`NasEditorFrame`, `NasSaveState`,
  `NasFrameSection`), `nas-dashboard-frame` (`NasDashboardFrame`) and `nas-wizard-frame` (`NasWizardFrame`, `NasWizardStep`).
- `@naswerks/ui-kit/layouts`: the leave guard, `injectLeaveGuard` (`NasLeaveGuard`) and `confirmLeave` (`NasLeavePage`). One `unsaved`
  is read by a route's `canDeactivate` and by the browser's unload.
- The tabs' hook `data-part="tab"` on each tab.
- `@naswerks/ui-kit/forms/multi-select`: `search`, past ten options by default, a search box at the list's top that narrows it while
  the arrows and Enter go on to the list. `selectAll`, a first row that ticks every option the list shows or clears them: a locked
  choice stays as it is, and the row is partly ticked while some are. `summaryAfter`: past that many picks the trigger shows the count.
- `@naswerks/ui-kit/forms/combobox`: suggestions from the host while typing. `suggest` (`NasSuggest`, the text and an abort signal) is
  asked once the typing pauses, the earlier ask aborted and a late answer dropped. `loading` draws a loading line in the list;
  `query` is the text asked for; `typed` adds a row that takes the text as typed.
- `@naswerks/ui-kit/forms/common`: the list panel's `lead` row (`NasListLead`, `leadRowId`) and `busy` line; the option row's
  `partly`.

### Fixed

- A key pressed as a submenu opens reaches the submenu, not the menu above it.
- The arrows, Home and End typed in a select's search box move through its list.

## 0.3.0 — 2026-12-21

### Breaking

- `NasWords` gains `table`, the words the table's parts show: a host that writes a whole one, rather than the partial
  `provideUiKit()` takes, adds it.

### Added

- The table, a family of entries, one per part, with no `./table` entry above them: a page that never shows a part never loads it.
  None imports the CDK, `@angular/aria` or a picker.
- `@naswerks/ui-kit/table/source`: `tableSource()` (`NasTableSource`), a list's rows and everything a table draws about them. It is
  fed by the host's own `load` (a start, a count, the sort, the filter and an abort signal), and never fetches. It holds:
  - pages by number, or appended, and the newest answer per version of the list;
  - a refresh held while paused, and read near the screen in append mode;
  - nothing applied while a save is out, and a denied state;
  - a selection by key, every row loaded or every row matching, and children for tree rows;
  - `reset()` for a source kept across a sign-out, and `keepRowsOnError` for a page that keeps its rows when a new question fails.
- `@naswerks/ui-kit/table/source`: `table[nasTable]` (`NasTable`) hands the source to the parts inside the page's own table. It
  gives `aria-rowcount` while only some rows are drawn, and holds a server render until its first rows.
- `@naswerks/ui-kit/table/scroll-area`: `[nasTableScroll]` (`NasTableScroll`), a scroll area that fills what the page leaves. It keeps
  its scroll in the source across a table drawn again. `thead[nasStickyHeader]` (`NasStickyHeader`), a header of one or two rows that
  stays at its top.
- `@naswerks/ui-kit/table/sort`: `th[nasColumnSort]` (`NasColumnSort`), a header cell that sorts: ascending, descending, off; Shift
  adds a column; `aria-sort` on the first.
- `@naswerks/ui-kit/table/row`: `tr[nasTableRow]` (`NasTableRow`) and `[nasTableRowLink]` (`NasTableRowLink`): a press on the row
  presses its one link, which is its tab stop; `aria-rowindex` while only some rows are drawn.
- `@naswerks/ui-kit/table/state`: `tbody[nasTableState]` (`NasTableState`, the table state rows). A placeholder in each cell while
  the list loads, the empty sentence, the error with Retry and the denied sentence. Then the next page's loading and error rows. A part on
  the page's own `<tbody>`, not a `nas-table-state` element, so a server-rendered table hydrates.
- `@naswerks/ui-kit/table/infinite-scroll`: `table[nasInfiniteScroll]` (`NasInfiniteScroll`), the next page asked for as the end comes
  near, once per page, until the end.
- `@naswerks/ui-kit/table/virtual-rows`: `tbody[nasVirtualRows]` (`NasVirtualRows`, the virtual rows): only the rows near the screen
  drawn between two spacer rows, each row measured as it draws; every row in print.
- `@naswerks/ui-kit/table/select`: `input[nasRowSelect]` (`NasRowSelect`) and `input[nasRowSelectAll]` (`NasRowSelectAll`): a row's box
  and the header's, a locked row's box `aria-disabled` with its reason.
- `@naswerks/ui-kit/table/pin`: `[nasColumnPin]` (`NasColumnPin`), the first one or two columns held at the start edge.
- `@naswerks/ui-kit/table/resize`: `th[nasColumnResize]` (`NasColumnResize`), a column widened or narrowed by pointer and by keyboard.
- `@naswerks/ui-kit/table/filters`: `[nasColumnFilter]` (`NasColumnFilter`), a column's filter slot bound to the source's filter;
  `nas-filter-chips` (`NasFilterChips`), the filter as removable chips with Clear all; `setColumnFilter()`.
- `@naswerks/ui-kit/table/cell-error`: `nas-cell-error` (`NasCellError`), a cell's error, its words on hover, on focus and to a reader.
- `@naswerks/ui-kit/table/tree`: `groupRows()` and `treeRows()`, groups and trees flattened into rows with a depth, open by key.
- `@naswerks/ui-kit/table/columns`: `columnsOf()`, columns built from data at run time.
- In print, a kit table draws every row it holds, its header and pinned columns standing still and no cell cut short
  (`styles/ui-kit.css`). With `styles/refinements.css`, a pinned header cell keeps the header row's ground.
- The guide's Tables page: the source and its parts, print, and the recipes a host writes (ids on rows and cells, cell editing, row
  drag, grouped headers, a row's menu).

## 0.2.0 — 2026-12-21

### Breaking

Types a host may tell apart, switch over or write whole gain members. Code that covers each member covers the new ones:

- `NasGlyphValue` gains a third form, `{ component, inline }` (`NasGlyphComponent`): code that tells a drawing from a component class
  tells this form apart too.
- `NasAlertKind` gains `'success'`.
- `NasTooltipMode` gains `'bubble'`, which is also the default (below, under Changed).
- `NasGlyphName` gains `'success'`.
- `NasMenuItem` gains `icon` and `items`: code that reads or copies an item's keys sees them.
- `NasBehaviour` gains `tooltipDelayMs`, `toastCloseAfterMs` and `toastMinimumMs`, and `NasWords` gains `confirm`, `toast`, `field`,
  `pageState`, `select.search`, `select.clear`, `select.stale`, `select.fix`, `alert.close` and `dialog.busy`: a host that writes a whole
  one, rather than the partial `provideUiKit()` takes, adds them.
- `NasControlState` implements `NasFieldControl`, so it gains `fieldStatus` and `focusTarget()`: a control that extends it and has its
  own member of either name, of another shape, renames it.

### Added

- `nas-dialog` (`NasDialog`): a modal dialog on the browser's own `<dialog>`, its band, body and act's bar, sized `sm` to `xl`. While
  `busy` it refuses Escape, the backdrop and the close mark. It sets nothing on the page's `body`.
- `NasConfirm`: `ask()` opens a confirmation and runs its act (`run`) inside it. It is busy while the act runs and refuses a second
  press; the act's failure shows inside, and it closes on success. With an affected list (five, then "and N more"), a phrase to type
  and a ready gate.
- `NasToast` and `nas-toast-host`: toasts by id (`show`, `update`, `replace`, `close`). An error stays until it is closed; the others
  close by themselves and wait while hovered or focused. The waiting kind has its moving bar, its least time on screen and its "still
  running". An action, a link or the whole toast is pressable, and every toast is read aloud. The shell draws the host.
- `nas-side-panel` (`NasSidePanel`): a full-height panel at the start or end edge, modal or beside the page.
- `NasFloating` and `nas-live-region`: what must stay usable over an open modal dialog (the toasts, a site banner) moves into the
  topmost one. Words said aloud go through that dialog's own live region.
- The alert banner's `success` kind, its `site` look (across the top of the screen, usable over an open dialog), a close mark
  (`closable`, `dismiss`), and the `[banner-details]` and `[banner-actions]` slots.
- The tooltip opens on hover after `behaviour.tooltipDelayMs` and at once on keyboard focus, and the pointer may move onto its bubble.
  `nasTooltipWhen="cut"` shows it only while the host's text is cut. `nasTooltipOnFocus` turns the focus opening off, for a host that
  opens it on its own press. Inside an open dialog the bubble is drawn inside the dialog.
- A glyph registered as `{ component, inline: true }` (`NasGlyphComponent`) stands at its line's width.
- `@naswerks/ui-kit/forms/field`: `nas-field` (`NasField`), the frame around one control, and `nasFieldInput` (`NasFieldInput`) for a
  native input. It shows the control's label, required mark, hint, error and disabled reasons from the control's own state, in each
  binding way. It has its editable, loading, preview and read-only states, a clear button and a leading slot. Its contract is in the
  main entry: `NAS_FIELD_CONTROL` with `NasFieldControl`, `NasFieldStatus` and `NasFieldError`. Every value control provides it.
- The select's search box past ten options (`search`), its clear button (`clearable`), wrapping labels (`wrap`), and a stored value
  that is no longer an option shown with its mark and Fix (`staleLabel`).
- The menu's icons (`NasMenuItem.icon`), submenus (`NasMenuItem.items`) and `[nasContextMenu]` (`NasContextMenu`), its items on a
  right-click; a list panel opened at a point (`within`) is drawn inside its opener's dialog.
- `@naswerks/ui-kit/layouts`: `nas-list-frame`, `nas-settings-frame`, `nas-message-frame` and `nas-page-state` with `pageStateOf`.
- The `success` glyph; the words `confirm`, `toast`, `field`, `pageState`, `select.search`, `select.clear`, `select.stale`, `select.fix`,
  `alert.close` and `dialog.busy`; the behaviour `tooltipDelayMs`, `toastCloseAfterMs` and `toastMinimumMs`.

### Changed

- The tooltip's default under a mouse is its bubble (`behaviour.tooltip: 'bubble'`), and the words are the host's description at
  rest. `provideUiKit({ behaviour: { tooltip: 'title' } })` keeps the browser's title under a mouse. Keyboard focus opens the bubble
  in both modes.
- The menu runs on `@angular/aria`'s menu, its submenus drawn inside a dialog the menu opens in; its keys, its focus and its hooks
  are as they were.
- The config field draws its label and hint through `nas-field`.

## 0.1.1 — 2026-12-21

### Fixed

- `nasFollowBottom` keeps a reader at the bottom when the new rows take their height after the render. `follow()` measures the
  bottom after the next render and then the next frame, from the document's own window. Measured straight after the render, the
  scroll could land short of those rows. The scroll event that followed read the reader as having left the bottom, and the list
  stayed there.

## 0.1.0 — 2026-12-20

### Added

- The main entry's parts: the page header, the editable title, the pager, the detail tabs and their panel, the detail list, and the
  value and its kinds' registry (`provideValueKinds`). The empty state, the alert banner, the loading spinner, the modal band, the
  record view, the identity band, the tooltip button and the copy button.
- The main entry's directives and helpers: the tooltip, click-outside, auto-close and follow-bottom directives, the record grid's
  helpers, the screen signals, the general formatters and the glyphs (`nas-glyph`). One id generator (`NasIds`), and `provideUiKit`
  with its looks, behaviour, words, formats, glyphs and test-id attribute.
- The pickers, one entry each: `@naswerks/ui-kit/forms/select`, `/combobox`, `/multi-select`, `/menu`, `/popover` and
  `/config-field`. What they share is in `@naswerks/ui-kit/forms/common`: the option model, the list panel and its row, the row
  template and the menu item. Every value control is an Angular form control (`FormValueControl`).
- `@naswerks/ui-kit/testing`: the drivers for a host's specs, the fake screen and `installJsdomStandIns()`.
- The roles' text inks: a part writes coloured text through `nas-text-{role}` and its outline triggers through `nas-btn-ink`, each
  reading `--ink-{role}`. With no theme engine, the ink is the role mixed toward the page's text colour, the role keeping 25 %
  (`--nas-ink-share-{role}`).
- `@naswerks/ui-kit/engine`, with no Angular: a theme's definition (`NasThemeDefinition`) and its schemes (Light, Dark, Darker),
  `derivePalette`, the seed's writer (`themeSeedCss`) and the stylesheet's own arithmetic read back (`engineTokens`). The gates and
  their runner (`runGates`, `measureGates`), the data-viz ranks' search (`rankDataViz`), a plain daisyUI theme's check
  (`checkPlainTheme`) and the example theme (`NAS_EXAMPLE_THEME`).
- `styles/engine.css`, opt-in: every colour of a theme on the engine from its seed and the scheme, and the soft ladder. The data-viz
  colours and their utilities, and each role's ink in every theme scope. Tailwind's own `text-{role}` and `decoration-{role}`
  read the ink beside it. `styles/example-theme.css` is the example theme's seed.
- `@naswerks/ui-kit/theme`: `provideThemes`, for the engine's themes and plain daisyUI themes beside them. The theme's state
  (`NasThemeState`, its signal service and its storage, under the keys `nasLayout.theme` and `nasLayout.scheme`). The theme menu
  (`nas-theme-menu`), and a region on a theme of its own (`nasThemeRegion`).
- `first-paint.js`, opt-in: paints a saved theme and scheme in the first frame; a strict content security policy allows it by its
  hash, `sha256-FYupOrNdAhLGgtlFs77gPI3qdb7b2YAEocTWdG7oLXw=`.
- `@naswerks/ui-kit/shell`: an application's frame (`nas-shell`), the sidebar, the top bar with its centre and end slots, the menu
  tree, the mobile menu and the footer. They are configured by `provideNasShell`: the menu as a list or a signal, an item's tag
  beside its label. They stand behind the shell's state (`NasShellState`, under the key `nasLayout.showSideBar`).
- `@naswerks/ui-kit/ngxs`: the theme's and the shell's state in an NGXS store, named `nasLayout` (`provideNgxsLayout`), and the
  keys a host's storage plugin keeps (`NAS_LAYOUT_STORAGE_KEYS`).
- `looks.pillTrigger` draws every picker's pill trigger: the select's, the multi-select's and the menu's.
- The glyphs `menu`, `sidebar`, `sun`, `moon` and `palette` (`NasGlyphName` widens to them), and the words of the theme menu
  and the shell (`NasWords` widens by `themeMenu` and `shell`).
- `@naswerks/ui-kit/examples`: examples of the theme menu, the frame, the sidebar, the top bar, the menu tree, the mobile menu and
  the footer.

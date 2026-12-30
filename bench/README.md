# The table benchmark

How fast the kit's table is, measured, in two ways:

- `npm run bench:compare` draws the same rows in the kit's table and in AG Grid Community, measures both, and writes
  [`RESULTS.md`](RESULTS.md) with a verdict for each scenario.
- `npm run bench` checks the kit's table against itself, with no other grid and no limit in milliseconds. It is fit for CI: it
  exits 1 on a breach and names it.

Nothing here is part of the published package. The folder has its own `package.json` and lockfile, and the repository's root gains
two script lines.

## Run it

After a clone, two commands:

```sh
npm ci                  # the kit's own packages, at the root
npm run bench:compare   # the comparison: writes bench/RESULTS.md and bench/results.json
```

The command gets what it lacks by itself, once, and says so as it does: the benchmark's own packages (Angular, AG Grid Community,
GraphQL for the test server, Playwright), Chromium for Playwright, and a build of the kit. A build that is already there is used as
it is, so after a change to the kit run `npm run build` again.

```sh
npm run bench:compare -- --rounds 1       # a quick look: one run of each page for each grid; a few minutes, to dist/bench
npm run bench:compare -- --only L2,S3     # some scenarios; the results go to dist/bench and bench/RESULTS.md is left alone
npm run bench:compare -- --rounds 2       # fewer runs than the five of a full run; to dist/bench likewise
npm run bench:compare -- --kit 0.10.0     # the same against a released kit from npm, as the control; writes bench/RESULTS.0.10.0.md

npm run bench                             # the kit's own check
npm run bench -- --self-test              # the check's own check: over a table that draws every row it must be red
```

In CI and on the cloud VM the browser is the one in Playwright's image, whose version is the `playwright` in `bench/package.json`
and the `@playwright/test` at the root. Raise the three together.

A full comparison takes about 20 minutes, the check about 4. Run them on a machine that does nothing else: the comparison is of
two grids on the same machine in the same run, and other work moves both.

## Beside AG Grid Enterprise

The comparison in this folder is with AG Grid Community, which is free. If you hold a license for AG Grid Enterprise, one switch
runs the same scenarios beside it:

```sh
npm run bench:compare -- --enterprise
AG_GRID_LICENSE_KEY="your key" npm run bench:compare -- --enterprise
```

- The command installs `ag-grid-enterprise`, at the version of the Community edition here, into `bench/node_modules` alone. No
  manifest and no lockfile changes, and `npm ci --prefix bench` takes it out again.
- Every page that draws AG Grid loads all the Enterprise modules beside the Community ones. A server's list is read by the
  Enterprise edition's server-side row model in place of the infinite row model. Rows the page holds are drawn by the client-side
  row model, which the two editions share.
- The license key is read from the environment and goes to the page with its address. It is written to no file. Without one the
  grid runs in its trial mode and says so in the browser's console, which the results' notes repeat.
- The results are yours. They are written to `dist/bench` as `RESULTS.enterprise.md` and `results.enterprise.json`, never into
  this folder, and the size row is left out, since it weighs the Community modules. AG Grid Enterprise is a paid product: read its
  license before you publish numbers measured with it.

## What is drawn

One Angular application, built once for production, zoneless, every component `OnPush`. Its address says what a page draws
(`src/app/case.ts`): the kit's table or AG Grid, over the same rows, the same columns at the same widths, rows 48 px tall, in a
box of 1200 by 600 px. Each grid's code is loaded only by the page that draws it.

The rows are the same on every run, and nearly every row has a name and an amount of its own: a million rows hold 997,433
different names and 951,200 different amounts. A sort is measured on those.

- **The kit's side** is a table as a page writes one: `tableSource` over `localRows`, `nasTableScroll`, `nasStickyHeader`,
  `nasVirtualRows`, `nasTableRow`, a `nasColumnSort` on every header cell (`src/app/kit-*.ts`).
- **AG Grid's side** is AG Grid Community with its client-side row model for rows the page holds, and its infinite row model for
  a server's list (`src/app/ag-*.ts`). It is set up the way its makers advise for speed: no row animation, plain value cells
  except where a scenario asks for components, a row id for updates, and the same row and header heights. AG Grid Enterprise is
  not installed.

The kit under test is copied to `bench/node_modules/@naswerks/ui-kit`: this tree's build with `--kit local` (the default), or a
released version fetched from npm with `--kit <version>`. A copy, not a link, so the kit finds Angular where an application that
installed it would.

## What is measured

Local rows: an array in the browser.

| #   | Scenario                                                | Sizes                                                                       | Read                                                                                                 |
| --- | ------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| L1  | First draw                                              | 5,000, 100,000 and 1,000,000 rows of 6 columns; 1,000 rows of 5,000 columns | ms from the grid being put on the page to its rows painted                                           |
| L2  | Steady scroll, 96 px a frame                            | 5,000, 100,000, 500,000 and 1,000,000 rows                                  | processor ms a frame, script and layout apart; the share of frames with a blank area                 |
| L3  | Fast scroll, 960 px a frame                             | the same                                                                    | the same                                                                                             |
| L4  | Wide table scrolled down                                | 10,000 rows of 50 and of 200 columns; 1,000 rows of 5,000 columns           | the same, and the elements in the grid                                                               |
| L5  | Wide table scrolled sideways                            | 10,000 rows of 200 columns; 1,000 rows of 5,000 columns                     | the same                                                                                             |
| L6  | Rows of three heights                                   | 20,000 rows                                                                 | processor ms a frame; the share of frames in which a row moved by more than the scroll               |
| L7  | Cells that are Angular components                       | 10,000 rows, a link and a badge in each                                     | processor ms a frame                                                                                 |
| L8  | Jump to the middle and to the end                       | 100,000 and 1,000,000 rows                                                  | ms to rows painted; the row that lands                                                               |
| L9  | Sort by number, sort by text, filter by text            | 100,000 and 1,000,000 rows                                                  | ms to the new rows painted                                                                           |
| L10 | 100 updates one by one; 1,000 in one call               | 5,000, 100,000 and 1,000,000 rows                                           | ms to the first changed row painted                                                                  |
| L11 | Memory, the rows left out                               | 100,000 and 1,000,000 rows                                                  | MB the grid adds to the JavaScript heap and the buffers of its arrays, after a forced collection     |
| L12 | JavaScript added to an app, gzipped                     | every table entry; AG Grid's needed modules                                 | kB over an empty Angular application                                                                 |
| L13 | A stream of updates: 1,000, 10,000 and 100,000 a second | 100,000 rows; 10,000 a second into 1,000,000 rows                           | processor ms a frame, script and layout apart; the rows put in a second; ms until the last one shows |
| L14 | Four selects in every row                               | 10,000 rows, the kit's select in four cells of each                         | processor ms a frame                                                                                 |

Server rows: a GraphQL server in this folder (`run/lib/server.mjs`), 50 ms away, with 100,000 rows and at most 200 rows a request.
It serves the list the way a HotChocolate server does, in both paging shapes, each with `where` and `order`: by offset
(`rows(skip, take)` answering `items` and `totalCount`) and as a connection (`rowsConnection(first, after)` answering `nodes`,
`pageInfo { endCursor hasNextPage }` and `totalCount`). Both grids read blocks of 100 rows and wait 100 ms for a fast scroll to
stop before they load.

| #   | Scenario                                     | Read                                                                       |
| --- | -------------------------------------------- | -------------------------------------------------------------------------- |
| S1  | First rows                                   | ms                                                                         |
| S2  | Jump to row 50,000                           | ms, requests, the row that lands                                           |
| S3  | Drag the scrollbar to row 80,000 in 60 steps | seconds of drag, requests, ms to rows after letting go, the row that lands |
| S4  | Steady scroll through 2,000 rows             | the share of frames showing a placeholder; requests                        |
| S5  | Sort, then filter, on the server             | ms less the server's own time; requests                                    |
| S6  | Memory after 100 blocks with a limit of 10   | MB; rows kept                                                              |
| S7  | Page after page on cursor paging             | requests for 2,000 rows; rows held twice                                   |

How each is read:

- **Processor ms a frame** is Chromium's own count (`Performance.getMetrics`) around a scroll that does nothing but scroll and
  wait for the next frame: every task of the main thread, and of that the script and the layout with the style it follows. Sixty
  frames, or as many as fit in two seconds, and never fewer than twelve. 16.7 ms is a frame at 60 a second.
- **A blank area** is read on a second pass of the same scroll that stops after each painted frame. A frame has one when more than
  5 % of the viewport, under the header, is covered by no loaded row. A row that is only a loading placeholder covers nothing.
- **Rows painted** means the viewport is covered to within 2 % by loaded rows and shows no placeholder.
- **A time to rows painted** is read at the first painted frame that shows them, so it comes in steps of a frame. Two readings
  under 33 ms are one frame or two, and the verdict between them can turn on a few milliseconds.
- **The row that lands** is the row at the top of the viewport after a jump, or the last row for a jump to the end. A jump that
  shows another row than the one it was for is behind, whatever its time. The jumps of L8 move the scroll bar: to half its range,
  and to its end.
- **A row out of place** (L6): one row in ten is 96 px tall and one in ten 72 px. From the middle of the list, forty frames up
  into rows nobody has seen, then forty down. A row drawn before and after a step should have moved by the step. A frame counts
  when one is more than a pixel off, and the farthest any row was off is printed.
- **A reading that found no rows** within its cap reads "no answer", and a note under the tables says where the grid stood: how
  far it was scrolled, which rows it had drawn and how far they were from the viewport.
- **S4** scrolls at 192 px a frame, four rows, so that a block of 100 rows passes in less than half a second.
- **S5** takes the time from the call to the new rows painted, less the test server's own work on the requests made, which it
  writes down for each. The 50 ms a request is away stays in.
- **S6** visits 100 blocks one after another with no wait for the scroll to stop, each waited for.
- **L13** puts changed rows in for two seconds, the rows that are due in each frame, one call for each row: the kit's `setRow`,
  and AG Grid's `applyTransactionAsync`, its call for many changes a second, which gathers them and puts them in every 50 ms.
  The rows are from all over the list, so nearly all of them are off the screen, and the first row is changed in every frame so
  the screen shows the stream. The changed rows are made before the clock starts. A grid that falls behind is given what it
  missed in the next frame, and the rows it took a second are printed.
- **L12** builds three applications: an empty one, one with every export of every `./table/*` entry of the kit, and one with AG
  Grid and the modules that give it what those entries give (`size/ag.ts`). The kit's styles come with the application's
  Tailwind build and are not counted. AG Grid's theme is part of its JavaScript and is.

## The rules of a fair run

The script keeps them (`run/compare.mjs`):

- The two grids take turns at going first, round by round: kit then AG Grid, AG Grid then kit.
- Each page is a browser of its own, opened for one grid at one size and closed again.
- A row of the results is the middle one of five runs, printed with the least and the most.
- Every reading has a time cap. A page that gives no answer costs one cap, and reads "no answer".
- The kit's version, AG Grid's, Angular's, the browser, the processor, its cores, the memory and the date are written down.
- A verdict for each row, from the kit's first reading over AG Grid's on that machine in that run: **ahead** under 0.9, **level**
  from 0.9 to 1.15, **behind** over 1.15. Every reading here is one where less is better. A row's further readings can only take
  its verdict down, when the kit is behind on one of them: the frames with a blank area or a placeholder, the requests, the rows
  kept. The script and layout times and the element counts are printed and decide nothing.
- `RESULTS.md` and `results.json` are written by the script and never edited.
- A claim has a control. `RESULTS.0.10.0.md` is the same comparison of the released 0.10.0, which lacks the parts measured here: where
  this file says ahead or level, that one says behind or "not in this kit". A harness that could not tell the two apart would prove
  nothing.

## The kit's own check

`npm run bench` has no AG Grid in it and no limit in milliseconds, so it gives the same answer on a slow machine as on a fast one:

| Rule     | Holds when                                                                                                       |
| -------- | ---------------------------------------------------------------------------------------------------------------- |
| rows     | the script work of a frame of a steady scroll at 100,000 rows is at most 1.5 times that at 5,000 rows            |
| columns  | at 200 columns it is at most 1.5 times that at 20 columns (a kit with virtual columns)                           |
| elements | the table holds fewer than 800 elements at every size measured                                                   |
| blocks   | a jump in a server's list makes at most 2 requests, and a drag of the scroll bar at most 3 (a kit with `blocks`) |
| size     | the table's entries add less than 60 kB of gzipped JavaScript to an empty application (1 kB is 1,000 bytes)      |
| data     | at 100,000 rows, at least 90 rows in 100 hold a name of their own, and as many an amount of their own            |

`rows` and `columns` take the middle of five runs at each size, the two sizes in turn; `blocks` the middle of three.

`npm run bench -- --self-test` runs `rows` and `elements` over the same table with its virtual rows taken out, so that every row
is drawn. It passes only when the check is red and `elements` is among the breaches: a check that cannot see a table with no
windowing would see no slower one either.

## Parts a kit may lack

The app must build against every kit it is pointed at, a released one included. So each part that a kit may not have is used in
one file under `src/parts/`, beside a stub the app is built with instead:

| Part              | In the kit as                                           | Its file                      | Without it                                                 |
| ----------------- | ------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------- |
| `blocks`          | `tableSource({ mode: 'blocks', loadDelay, maxBlocks })` | `blocks.ts`, `blocks.html`    | S1 to S6 read "not in this kit"                            |
| `virtual-columns` | `@naswerks/ui-kit/table/virtual-columns`                | `virtual-columns.ts`, `.html` | L4 and L5 draw every column, and the results say so        |
| `set-rows`        | `source.setRows(rows)`                                  | `set-rows.ts`                 | the 1,000 updates of L10 read "not in this kit"            |
| `graphql`         | `@naswerks/ui-kit/table/graphql`                        | `graphql.ts`                  | the kit's lists are read through the page's own connection |

The runner reads the kit it placed (`run/lib/kit.mjs`): the two entries by the package's `exports`, the two calls by the source
entry's typings. For each part it then builds the app with the part's file or with `<part>.stub.ts`, through the `@parts/*` paths
of a TypeScript configuration it writes to `dist/bench`. A scenario whose part is missing reads "not in this kit", never a number.
`--without blocks,graphql` builds a part from its stub though the kit has it.

## The folder

```text
package.json, package-lock.json   the benchmark's own packages; private
angular.json, tsconfig.json       one workspace: the app, and three small applications that are weighed
src/app/                          the case a page draws, the rows, and a component for each grid in each kind of list
src/parts/                        the parts a kit may lack, each beside its stub
src/probe/probe.ts                the readings, inside the page: one set over either grid
size/                             the empty application, the kit's table entries, AG Grid's needed modules
run/compare.mjs, run/check.mjs    the two commands
run/lib/                          the kit under test, the builds, the browser, the test server, the steps, the report
RESULTS.md, results.json          the last full comparison
RESULTS.0.10.0.md, results.0.10.0.json   the same comparison of kit 0.10.0, kept as the control
```

Everything a run builds goes to the repository's `dist/bench`. The kit under test, each released kit fetched, and the list of
table entries that is weighed are kept in `bench/node_modules`.

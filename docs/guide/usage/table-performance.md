---
title: 'Table performance'
description: 'Stress tests you can run, and how the table measures beside a leading enterprise data grid with a million rows, 5,000 columns and many updates.'
order: 3
keywords:
  - 'performance'
  - 'speed'
  - 'benchmark'
  - 'stress test'
  - 'million rows'
  - 'large data'
  - 'virtual scroll'
  - 'virtual columns'
  - 'live updates'
  - 'streaming'
  - 'data grid'
  - 'comparison'
  - 'bundle size'
  - 'memory'
---

The table draws only the rows and columns on screen, so a list of a million rows scrolls like a list of a hundred. Below are stress
tests you can run in your own browser, the numbers a script measured, and how to measure them yourself.

## Try it

### A million rows

Sorting and filtering happen in the browser. Below the table you see how long the last one took on your machine.

```example
guide-table-performance-rows
```

The rows are in an array, and [`localRows`](../../components/data/table.md#from-an-array) sorts and filters them.
[Virtual rows](../../components/data/table-scrolling.md#virtual-rows) draw the few dozen rows near the screen.

### 5,000 columns

This table has five million cells. [Virtual columns](../../components/data/table-scrolling.md#virtual-columns) draw the columns near
the screen, and the first column stays pinned.

```example
guide-table-performance-columns
```

### Many updates a second

Each change is one call of `setRow`. You don't have to collect the changes yourself: the table draws once a frame, however many arrive.

```example
guide-table-performance-stream
```

### A long list on a server

In [`blocks` mode](../../components/data/table.md#scroll-anywhere) the table loads only the rows the user scrolls to. A jump to the
middle of the list takes two requests.

```example
table-blocks
```

## Measured

The kit's repository has a script that draws the same rows in the kit's table and in a leading enterprise data grid, in one Angular
application, and measures both in Chrome. These are its results from December 29, 2026, with that grid's free edition, on an 8-core server. In every row,
less is better.

| What was measured                                           | The kit           | The other grid     |
| ----------------------------------------------------------- | ----------------- | ------------------ |
| Scroll 100,000 rows: work per frame                         | 1.3 ms            | 4.7 ms             |
| Scroll 1,000,000 rows: work per frame                       | 3.5 ms            | 5.2 ms             |
| Scroll a table of 200 columns down: work per frame          | 1.9 ms            | 5.6 ms             |
| Scroll a table of 200 columns sideways: work per frame      | 3.4 ms            | 7.2 ms             |
| Scroll a table of 5,000 columns sideways: work per frame    | 3.4 ms            | 7.8 ms             |
| Draw 1,000,000 rows for the first time                      | 28 ms             | 899 ms             |
| Sort 1,000,000 rows by a number                             | 362 ms            | 3,192 ms           |
| Sort 1,000,000 rows by text                                 | 1,130 ms          | 3,886 ms           |
| Filter 1,000,000 rows by text                               | 254 ms            | 1,224 ms           |
| Change 100 of 1,000,000 rows, one call each                 | 281 ms            | 9,241 ms           |
| 10,000 changes a second in 100,000 rows: work per frame     | 1.8 ms            | 3.8 ms             |
| 10,000 changes a second in 1,000,000 rows: work per frame   | 9.2 ms            | 28.5 ms            |
| Memory for 1,000,000 rows, not counting the rows themselves | 23.8 MB           | 199.6 MB           |
| JavaScript added to an application, gzipped                 | 55.4 kB           | 307.0 kB           |
| 100,000 rows on a server: the first rows                    | 76 ms             | 218 ms             |
| 100,000 rows on a server: jump to row 50,000                | 98 ms, 2 requests | 174 ms, 2 requests |
| 100,000 rows on a server: frames that show a placeholder    | 0%                | 27%                |

A browser has 16.7 milliseconds for a frame at 60 frames a second.

The script measures 50 scenarios. In 41 the kit's number is under 90% of the other grid's. In the other 9 the two are within 15% of each other.
Those are scenarios where both need one frame, the same requests or the same memory: jumping to a row, changing 1,000 rows in one call,
dragging the scrollbar of a list on a server, the memory such a list keeps, and reading a list page after page with a cursor.
`bench/RESULTS.md` in the kit's repository names the grid and its version, and has every scenario with the lowest and the highest
of its five runs.

How to read these numbers:

- They come from one machine. On another machine the times differ, and the ratio between the two grids differs less.
- The rows hold a million different names and nearly as many different amounts, so a sort has a million values to put in order.
- The other grid runs with the settings its own documentation recommends for speed. Its paid edition was not measured.
- The comparison covers what both do: drawing, scrolling, sorting, filtering and updating rows. The other grid has features this table doesn't
  have.
- The JavaScript size is every table entry of the kit together, and for the other grid the modules that do the same. Your application only
  loads the entries it imports.

## Measure it yourself

The script is in the kit's repository, in `bench/`. It needs Node, and after a clone it is two commands:

```sh
git clone https://github.com/naswerks/ui-kit
cd ui-kit
npm ci
npm run bench:compare
```

The command installs what it lacks by itself, once: the script's own packages, the browser it drives and a build of the kit. Then it
builds one application, opens each scenario in Chromium for each grid in turn, five times, and writes `bench/RESULTS.md`. A full run
takes about 20 minutes. Run it on a machine that does nothing else. `bench/README.md` says how each number is read.

For a quick look, run each scenario once. It takes a few minutes:

```sh
npm run bench:compare -- --rounds 1
```

To compare a released version of the kit, pass it: `npm run bench:compare -- --kit 0.10.0`. To run some scenarios, name them:
`npm run bench:compare -- --only L9,L13`.

## Keep your own table fast

- Use [virtual rows](../../components/data/table-scrolling.md#virtual-rows) when a table can have more than a few hundred rows, and
  [virtual columns](../../components/data/table-scrolling.md#virtual-columns) when it has more than a few dozen columns.
- When a row changes, call `setRow` with the new row. Don't load the whole list again.
- For a long list on a server that pages by position, use [`blocks` mode](../../components/data/table.md#scroll-anywhere). A server that
  pages with a cursor can only load page after page, so use `append` mode and [infinite scroll](../../components/data/table-scrolling.md#infinite-scroll).
- Sort and filter on the server when the list is too large to load. In the browser, a million rows is fine.

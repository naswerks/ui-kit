#!/usr/bin/env node
/**
 * The kit's own check of its table's speed, with no other grid beside it and no limit in milliseconds, so a slow machine and a
 * fast one give the same answer. It exits 1 on a breach and names it.
 *
 *   npm run bench                       this tree's build of the kit (run `npm run build` first)
 *   npm run bench -- --kit 0.10.0       a released kit from npm
 *   npm run bench -- --self-test        the check's own check: over a table that draws every row it must be red
 *   npm run bench -- --no-build         with the app as it was last built
 *
 * The rules:
 *
 *   rows      the script work of a frame of a steady scroll at 100,000 rows is at most 1.5 times that at 5,000 rows
 *   columns   at 200 columns at most 1.5 times that at 20 columns (a kit with virtual columns)
 *   elements  the table holds fewer than 800 elements at every size measured
 *   blocks    a jump in a server's list makes at most 2 requests, a drag of the scroll bar at most 3 (a kit with `blocks` mode)
 *   size      the table's entries add less than 60 kB of gzipped JavaScript to an empty application
 *   data      at 100,000 rows, at least 90 rows in 100 hold a name of their own, and as many an amount of their own
 *
 * A rule whose part the kit lacks reads "not in this kit" and is no breach. A size that gives no answer in time is one.
 */
import { appIsBuilt, buildApp, buildSizes } from './lib/build.mjs';
import { flagsOf } from './lib/args.mjs';
import { openPage, serve } from './lib/browser.mjs';
import { placeKit } from './lib/kit.mjs';
import { out } from './lib/paths.mjs';
import { join } from 'node:path';
import { startServer } from './lib/server.mjs';
import { middle } from './lib/stats.mjs';
import { runSteps, scrollPass } from './lib/steps.mjs';

const MOST_TIMES = 1.5;
const MOST_ELEMENTS = 800;
const MOST_REQUESTS = { jump: 2, drag: 3 };
const MOST_KB = 60;
/** The least share of the rows whose name, and whose amount, no other row holds. */
const LEAST_DISTINCT = 0.9;
const ROUNDS = 5;
const SERVER_ROUNDS = 3;
/** How long a table may take to draw its first rows, in milliseconds. */
const DRAW_CAP = 20_000;

const shown = (value, digits = 1) => (value === null ? 'no answer' : value.toFixed(digits));

async function main() {
  const flags = flagsOf(process.argv.slice(2), { kit: 'value', 'self-test': 'switch', 'no-build': 'switch' });
  const selfTest = Boolean(flags['self-test']);
  const kit = placeKit(flags.kit ?? 'local');
  console.log(`bench: the kit is ${kit.label}, from ${kit.from}${selfTest ? '; the self-test draws every row' : ''}`);
  if (!flags['no-build'] || !appIsBuilt()) buildApp(kit);
  const site = await serve(join(out, 'app/browser'));
  const api = await startServer();
  const lines = [];
  const breaches = [];
  const rule = (name, ok, text) => {
    lines.push(`  ${ok === null ? 'none  ' : ok ? 'ok    ' : 'BREACH'}  ${name.padEnd(9)} ${text}`);
    if (ok === false) breaches.push(name);
  };
  /** The most elements seen at each size, for the rule that reads them all. */
  const elements = new Map();

  /** One page of rows the page holds: the script work of a frame of a steady scroll, and the elements the table held. */
  const scrolled = async (label, query) => {
    const page = await openPage(site.url, { ...query, grid: 'kit', ...(selfTest ? { window: 'off' } : {}) });
    const drawn = await page.call(DRAW_CAP + 5000, 'mount', DRAW_CAP);
    const read = drawn === null ? null : await scrollPass(page, 'y', 96, 120, 4000);
    const facts = drawn === null ? null : await page.call(10_000, 'facts');
    await page.close();
    const held = Math.max(read?.elements ?? 0, facts?.elements ?? 0);
    if (held > 0) elements.set(label, Math.max(elements.get(label) ?? 0, held));
    for (const note of new Set(page.notes)) console.log(`    ${label}: ${note}`);
    return read?.script ?? null;
  };

  /** The script work at a small size and at a large one, in turn, and whether the large one keeps within the limit. */
  const grows = async (name, small, large, rounds) => {
    const work = { small: [], large: [] };
    for (let round = 1; round <= rounds; round++) {
      for (const which of round % 2 === 1 ? ['small', 'large'] : ['large', 'small']) {
        const size = which === 'small' ? small : large;
        work[which].push(await scrolled(size.label, size.query));
        console.log(`  round ${round}/${rounds}  ${size.label}: ${shown(work[which].at(-1), 2)} ms of script a frame`);
      }
    }
    const [less, more] = [middle(work.small), middle(work.large)];
    const times = less === null || more === null ? null : more / Math.max(less, 0.01);
    const text = `script work a frame: ${shown(more, 2)} ms at ${large.label}, ${shown(less, 2)} ms at ${small.label}`;
    rule(
      name,
      times !== null && times <= MOST_TIMES,
      `${text}; ${times === null ? 'no ratio' : `${times.toFixed(2)} times`} (at most ${MOST_TIMES})`,
    );
  };

  const rounds = selfTest ? 1 : ROUNDS;
  await grows('rows', { label: '5,000 rows', query: { rows: 5000 } }, { label: '100,000 rows', query: { rows: 100_000 } }, rounds);

  // The self-test reads the two rules a table that draws every row must break or hang on; the others say nothing about it.
  if (!selfTest) {
    const columns = (count) => ({ label: `${count} columns`, query: { rows: 10_000, columns: count } });
    if (kit.parts['virtual-columns']) await grows('columns', columns(20), columns(200), rounds);
    else rule('columns', null, 'not in this kit: it has no virtual columns');
  }

  // A sort is measured on the rows' values. A generator that falls into a loop hands it the same few thousand values over and over,
  // and both grids then sort an easier list than the one the results name.
  if (!selfTest) {
    const page = await openPage(site.url, { rows: 100_000, grid: 'kit' });
    const held = await page.call(20_000, 'distinct');
    await page.close();
    const share = held ? Math.min(held.names, held.amounts) / held.rows : null;
    rule(
      'data',
      share !== null && share >= LEAST_DISTINCT,
      held
        ? `${held.names.toLocaleString('en-US')} names and ${held.amounts.toLocaleString('en-US')} amounts differ among ${held.rows.toLocaleString('en-US')} rows (at least ${LEAST_DISTINCT * 100} in 100)`
        : 'the page gave no answer',
    );
  }

  const most = [...elements].sort((a, b) => b[1] - a[1]);
  if (most.length === 0) rule('elements', false, 'no table drew its rows');
  else
    rule(
      'elements',
      most[0][1] < MOST_ELEMENTS,
      `${most.map(([label, count]) => `${count} at ${label}`).join(', ')} (fewer than ${MOST_ELEMENTS})`,
    );

  if (!selfTest && kit.parts.blocks) {
    const asked = { jump: [], drag: [] };
    for (let round = 1; round <= SERVER_ROUNDS; round++) {
      const page = await openPage(site.url, { list: 'server', paging: 'offset', wait: 100, grid: 'kit', api: api.url });
      const steps = [
        { step: 'toRow', row: 'jump', index: 50_000 },
        { step: 'drag', row: 'drag', index: 80_000, steps: 60 },
      ];
      const values = await runSteps(page, steps, api);
      await page.close();
      asked.jump.push(values.jump?.ms == null ? null : values.jump.requests);
      asked.drag.push(values.drag?.ms == null ? null : values.drag.requests);
      console.log(
        `  round ${round}/${SERVER_ROUNDS}  a server's list: a jump ${shown(asked.jump.at(-1), 0)} requests, a drag ${shown(asked.drag.at(-1), 0)}`,
      );
    }
    const [jump, drag] = [middle(asked.jump), middle(asked.drag)];
    const within = jump !== null && drag !== null && jump <= MOST_REQUESTS.jump && drag <= MOST_REQUESTS.drag;
    const text = `a jump made ${shown(jump, 0)} requests (at most ${MOST_REQUESTS.jump}), a drag ${shown(drag, 0)} (at most ${MOST_REQUESTS.drag})`;
    rule('blocks', within, text);
  } else if (!selfTest) rule('blocks', null, 'not in this kit: it has no `blocks` mode');

  site.close();
  api.close();

  if (!selfTest) {
    const kb = buildSizes(kit, { ag: false }).kit / 1000;
    rule('size', kb < MOST_KB, `the table's ${kit.entries.length} entries add ${kb.toFixed(1)} kB gzipped (less than ${MOST_KB})`);
  }

  console.log(`\nbench: ${kit.label}`);
  for (const line of lines) console.log(line);
  if (selfTest) {
    const sees = breaches.includes('elements');
    console.log(
      sees
        ? '\nbench: the self-test passed: the check is red over a table that draws every row'
        : '\nbench: THE SELF-TEST FAILED: the check did not find a table that draws every row',
    );
    return sees ? 0 : 1;
  }
  console.log(breaches.length === 0 ? '\nbench: no breach' : `\nbench: ${breaches.length} breached: ${breaches.join(', ')}`);
  return breaches.length === 0 ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error) => {
    console.error(`bench: ${error?.stack ?? error}`);
    process.exit(2);
  },
);

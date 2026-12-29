#!/usr/bin/env node
/**
 * The comparison: the kit's table beside AG Grid Community, scenario by scenario, in one Angular app that draws the same rows in
 * either. It builds the app against the kit under test, opens a page for each grid in turn, and writes the table of results with
 * a verdict for each row.
 *
 *   npm run bench:compare                       this tree's build of the kit (run `npm run build` first)
 *   npm run bench:compare -- --kit 0.10.0       a released kit from npm, as the control
 *   npm run bench:compare -- --only L2,S3       some scenarios; the results go to dist/bench, not to bench/
 *   npm run bench:compare -- --rounds 2         fewer runs of each page than the five of a full run; to dist/bench likewise
 *   npm run bench:compare -- --without blocks   a part built from its stub though the kit has it
 *   npm run bench:compare -- --enterprise       beside AG Grid Enterprise in place of Community; to dist/bench, never to bench/
 *
 * The rules of a fair run are kept here: the two grids take turns at going first, round by round; every page is a browser of its
 * own; each reading has a time cap; a row is the middle one of its runs with the least and the most beside it. A full run writes
 * bench/RESULTS.md and bench/results.json.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { buildApp, buildSizes } from './lib/build.mjs';
import { flagsOf, listOf } from './lib/args.mjs';
import { openPage, serve } from './lib/browser.mjs';
import { PAGES, RESULTS, SIZE_ROW } from './lib/catalogue.mjs';
import { factsOf } from './lib/facts.mjs';
import { placeKit } from './lib/kit.mjs';
import { bench, out } from './lib/paths.mjs';
import { plain } from './lib/plain.mjs';
import { gather, markdown, write } from './lib/report.mjs';
import { startServer } from './lib/server.mjs';
import { runSteps } from './lib/steps.mjs';

const FULL_ROUNDS = 5;

async function main() {
  const flags = flagsOf(process.argv.slice(2), {
    kit: 'value',
    only: 'value',
    rounds: 'value',
    without: 'value',
    enterprise: 'switch',
  });
  const enterprise = Boolean(flags.enterprise);
  if (enterprise && !existsSync(join(bench, 'node_modules/ag-grid-enterprise/package.json'))) {
    throw new Error('AG Grid Enterprise is not installed in bench/: `npm run bench:compare -- --enterprise` installs it for the run');
  }
  /** Its license key, from the environment alone: it goes to the page with its address and is written nowhere. */
  const license = enterprise ? (process.env.AG_GRID_LICENSE_KEY ?? '') : '';
  const rounds = Math.max(1, Math.floor(Number(flags.rounds ?? FULL_ROUNDS)) || FULL_ROUNDS);
  const only = flags.only ? listOf(flags.only).map((id) => id.toUpperCase()) : null;
  const unknown = (only ?? []).filter((id) => !RESULTS.some((row) => row.id === id));
  if (unknown.length > 0) throw new Error(`--only takes scenario numbers such as L2 or S3, not ${unknown.join(', ')}`);
  const rowOf = (key) => RESULTS.find((row) => row.key === key);
  const wanted = (key) => !only || only.includes(rowOf(key).id);

  const started = performance.now();
  const kit = placeKit(flags.kit ?? 'local', listOf(flags.without));
  const lacks = Object.keys(kit.parts).filter((name) => !kit.parts[name]);
  console.log(`compare: the kit is ${kit.label}, from ${kit.from}${lacks.length > 0 ? `; not in this kit: ${lacks.join(', ')}` : ''}`);

  if (enterprise) {
    console.log(
      `compare: AG Grid Enterprise is loaded beside Community${license ? '' : ', in its trial mode: set AG_GRID_LICENSE_KEY to give it a license key'}`,
    );
  }
  const folder = buildApp(kit, { enterprise });
  const runs = [];
  // The size is weighed with the Community modules a table needs: a run with Enterprise leaves the row out.
  if (wanted(SIZE_ROW) && !enterprise) {
    const sizes = buildSizes(kit, { ag: true });
    for (const grid of ['kit', 'ag']) {
      runs.push({ round: 1, page: 'three builds', grid, seconds: 0, notes: [], values: { [SIZE_ROW]: { kb: sizes[grid] / 1000 } } });
    }
    console.log(
      `compare: over an empty app, the kit's table entries add ${(sizes.kit / 1000).toFixed(1)} kB, AG Grid ${(sizes.ag / 1000).toFixed(1)} kB`,
    );
  }

  const site = await serve(folder);
  const api = await startServer();
  let browser = '';
  const pages = PAGES.map((page) => ({ ...page, steps: page.steps.filter((step) => wanted(step.row)) })).filter(
    (page) => page.steps.length > 0,
  );
  for (let round = 1; round <= rounds; round++) {
    for (const page of pages) {
      // The grid that goes first changes with every round: kit, AG Grid, then AG Grid, kit.
      for (const grid of round % 2 === 1 ? ['kit', 'ag'] : ['ag', 'kit']) {
        const has = (step) => grid === 'ag' || !rowOf(step.row).needs || kit.parts[rowOf(step.row).needs];
        const steps = page.steps.filter(has);
        if (steps.length === 0) continue;
        const began = performance.now();
        const opened = await openPage(site.url, { ...page.query, grid, api: api.url, ...(license && grid === 'ag' ? { license } : {}) });
        browser ||= opened.version;
        const values = await runSteps(opened, steps, api);
        await opened.close();
        const seconds = (performance.now() - began) / 1000;
        // The paid edition without a key prints a banner of some lines to the console on every page: said once, in a line.
        const said = opened.notes.map(plain);
        const banner = (note) => enterprise && /^console: \*/.test(note);
        const notes = [
          ...new Set([
            ...said.filter((note) => !banner(note)),
            ...(said.some(banner) ? ['it ran in its trial mode: no license key was given'] : []),
          ]),
        ];
        runs.push({ round, page: page.title, grid, seconds, notes, values });
        const read = Object.entries(values).map(([key, value]) => {
          const row = rowOf(key);
          const first = value[row.measures[0].key];
          return `${row.id} ${Number.isFinite(first) ? first.toFixed(row.measures[0].digits) : 'no answer'}`;
        });
        console.log(
          `round ${round}/${rounds}  ${grid === 'kit' ? 'kit    ' : 'AG Grid'}  ${page.title}: ${read.join(', ')}  (${seconds.toFixed(1)} s)`,
        );
        for (const note of notes) console.log(`    ${note}`);
      }
    }
  }
  site.close();
  api.close();

  const results = {
    rows: gather(runs, kit),
    runs,
    kit,
    facts: factsOf(kit, browser, enterprise),
    enterprise,
    rounds,
    seconds: (performance.now() - started) / 1000,
    only,
  };
  // Results beside the paid edition are the runner's own: they never go into the repository's folder.
  const whole = !only && rounds === FULL_ROUNDS && !enterprise;
  const written = await write(whole ? bench : out, results);
  console.log(`\n${markdown(results)}`);
  console.log(`compare: wrote ${written.page} and ${written.data}${whole ? '' : ' (a part of a run: bench/RESULTS.md is left as it was)'}`);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error(`compare: ${error?.stack ?? error}`);
    process.exit(2);
  },
);

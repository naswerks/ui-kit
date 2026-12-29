/**
 * A run's results as they are kept: each row's readings brought together and judged, then written as `RESULTS.md`, the table a
 * person reads, and `results.json`, every number of it.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RESULTS } from './catalogue.mjs';
import { AHEAD_UNDER, BEHIND_OVER, judged, summed } from './stats.mjs';

const shown = (value, digits = 0) => value.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** Whether a jump showed the row it was for, on every run that showed one. */
function landed(row, side) {
  const seen = side.lands.runs.filter((value) => value !== null);
  return seen.length > 0 && seen.every((value) => Math.abs(value - row.lands.row) <= row.lands.within);
}

/**
 * The verdict on a row. Its first reading gives it: the kit's middle over AG Grid's. A further reading the verdict reads can only
 * take it down, when the kit is behind on it, and so can a jump that shows the wrong row or a row a list holds twice.
 */
function verdictOf(row, kit, ag) {
  const read = row.measures.filter((measure) => measure.judged);
  const lead = judged(kit[read[0].key].middle, ag[read[0].key].middle, read[0].more);
  if (!lead) {
    if (kit[read[0].key].middle === null && ag[read[0].key].middle === null) return { verdict: 'no reading', ratio: null, why: '' };
    return kit[read[0].key].middle === null
      ? { verdict: 'behind', ratio: null, why: 'the kit gave no answer in time' }
      : { verdict: 'no reading', ratio: null, why: 'AG Grid gave no answer in time' };
  }
  let { verdict } = lead;
  let why = '';
  for (const measure of read.slice(1)) {
    const also = judged(kit[measure.key].middle, ag[measure.key].middle, measure.more);
    if (also?.verdict === 'behind' && verdict !== 'behind') {
      verdict = 'behind';
      why = measure.label;
    }
  }
  if (row.lands && !landed(row, kit)) {
    verdict = 'behind';
    why = 'the wrong row';
  }
  if ((kit.twice?.middle ?? 0) > 0) {
    verdict = 'behind';
    why = 'a row held twice';
  }
  return { verdict, ratio: lead.ratio, why };
}

/**
 * Brings the runs together: for every row a run filled, each grid's readings and the verdict. A row whose part the kit lacks
 * reads "not in this kit" and carries AG Grid's readings alone.
 */
export function gather(runs, kit) {
  const rows = [];
  for (const row of RESULTS) {
    const reads = (grid) => runs.filter((run) => run.grid === grid && row.key in run.values).map((run) => run.values[row.key]);
    // Every reading a run took of the row, the ones the table prints first: the file of numbers holds them all.
    const keysOf = (grid) => [
      ...new Set([...row.measures.map((measure) => measure.key), ...reads(grid).flatMap((read) => Object.keys(read))]),
    ];
    const side = (grid) => Object.fromEntries(keysOf(grid).map((key) => [key, summed(reads(grid).map((read) => read[key] ?? null))]));
    const missing = Boolean(row.needs && !kit.parts[row.needs]);
    if (reads('ag').length === 0 && reads('kit').length === 0) continue;
    const sides = { kit: missing ? null : side('kit'), ag: side('ag') };
    const verdict = missing ? { verdict: 'not in this kit', ratio: null, why: '' } : verdictOf(row, sides.kit, sides.ag);
    rows.push({ key: row.key, id: row.id, name: row.name, size: row.size, ...verdict, ...sides });
  }
  return rows;
}

/** One grid's readings of a row as a cell: the first with the least and the most of its runs, the others after it. */
function cell(row, side) {
  return row.measures
    .map((measure, at) => {
      const { middle, least, most } = side[measure.key];
      const label = measure.label ? `${measure.label} ` : '';
      if (middle === null) return measure.label ? `${measure.label}: no answer` : 'no answer';
      const text = `${label}${shown(middle, measure.digits)}${measure.unit}`;
      return at === 0 && least !== most ? `${text} (${shown(least, measure.digits)} to ${shown(most, measure.digits)})` : text;
    })
    .join('; ');
}

function table(rows) {
  const lines = ['| # | Scenario | Size | Kit | AG Grid | Kit ÷ AG Grid | Verdict |', '| --- | --- | --- | --- | --- | --- | --- |'];
  for (const result of rows) {
    const row = RESULTS.find((each) => each.key === result.key);
    const kit = result.kit ? cell(row, result.kit) : 'not in this kit';
    const ratio = result.ratio === null ? '' : shown(result.ratio, 2);
    const verdict = result.why ? `${result.verdict}: ${result.why}` : result.verdict;
    lines.push(`| ${result.id} | ${result.name} | ${result.size} | ${kit} | ${cell(row, result.ag)} | ${ratio} | ${verdict} |`);
  }
  return lines.join('\n');
}

/** What a reader must know to read the table right: a part the kit's side was built without, and what a page said. */
function notesOf(rows, runs, kit) {
  const notes = [];
  const without = (part) =>
    !kit.parts[part] && rows.some((result) => result.kit && RESULTS.find((row) => row.key === result.key).uses === part);
  if (without('virtual-columns')) notes.push('L4 and L5: the kit drew every column. This kit has no virtual columns.');
  if (without('graphql'))
    notes.push("The kit's server lists were read through the page's own connection. This kit has no `table/graphql`.");
  const said = new Map();
  for (const run of runs) {
    for (const note of run.notes) {
      const line = `${run.grid === 'kit' ? 'Kit' : 'AG Grid'}, ${run.page}: ${note}`;
      said.set(line, (said.get(line) ?? 0) + 1);
    }
  }
  for (const [note, times] of said) notes.push(times > 1 ? `${note} (${times} runs)` : note);
  return notes;
}

/** `RESULTS.md`, whole. The run's facts stand in a block of plain text. */
/**
 * The names of a run's two files. A released kit's carry its version, and a run with AG Grid Enterprise says so, so neither ever
 * takes the place of this tree's results beside AG Grid Community.
 */
function namesOf({ kit, enterprise }) {
  const of = [kit.from === 'npm' ? `.${kit.version}` : '', enterprise ? '.enterprise' : ''].join('');
  return { page: `RESULTS${of}.md`, data: `results${of}.json` };
}

export function markdown({ rows, runs, kit, facts, rounds, seconds, only, enterprise }) {
  const tally = (verdict) => rows.filter((result) => result.verdict === verdict).length;
  const part = (first) => rows.filter((result) => result.id.startsWith(first));
  const notes = notesOf(rows, runs, kit);
  const lines = [
    '# Table benchmark results',
    '',
    `Written by \`npm run bench:compare\`, never by hand. \`${namesOf({ kit, enterprise }).data}\` beside this file holds every reading of every run.`,
    '',
    '```text',
    `kit         ${facts.kit}`,
    `AG Grid     ${facts.agGrid}`,
    `Angular     ${facts.angular}`,
    `browser     ${facts.browser}, driven by Playwright ${facts.playwright}`,
    `machine     ${facts.machine}`,
    `Node        ${facts.node}`,
    `date        ${facts.date}`,
    `runs        ${rounds} for each grid on each page, the two grids in turn; ${Math.round(seconds / 60)} minutes in all`,
    ...(only ? [`only        ${only.join(', ')}`] : []),
    '```',
    '',
    `Each cell is the middle one of its runs, and for a row's first reading the least and the most of them. The verdict is the kit's`,
    `first reading over AG Grid's: **ahead** under ${AHEAD_UNDER}, **level** up to ${BEHIND_OVER}, **behind** over it. A further reading can only take`,
    'a verdict down. `bench/README.md` says what each row measures.',
    '',
    `**${tally('ahead')} ahead, ${tally('level')} level, ${tally('behind')} behind, ${tally('not in this kit')} not in this kit**, of ${rows.length} rows.`,
    '',
  ];
  if (part('L').length > 0) lines.push('## Local rows', '', table(part('L')), '');
  if (part('S').length > 0) lines.push('## Server rows', '', table(part('S')), '');
  if (notes.length > 0) lines.push('## Notes', '', ...notes.map((note) => `- ${note}`), '');
  return lines.join('\n');
}

/** A text as the repository's formatter writes it, where the formatter is installed. */
async function tidy(text, file) {
  try {
    const prettier = await import('prettier');
    return await prettier.format(text, { ...((await prettier.resolveConfig(file)) ?? {}), filepath: file });
  } catch {
    return text;
  }
}

/** Writes the two files of a run's results into a folder, and answers their paths. */
export async function write(folder, results) {
  const names = namesOf(results);
  const page = join(folder, names.page);
  const data = join(folder, names.data);
  mkdirSync(folder, { recursive: true });
  writeFileSync(page, await tidy(markdown(results), page));
  const { rows, runs, kit, facts, rounds, seconds, only, enterprise } = results;
  const kept = {
    facts,
    enterprise: Boolean(enterprise),
    kit: { version: kit.version, from: kit.from, parts: kit.parts, tableEntries: kit.entries },
    rounds,
    seconds: Math.round(seconds),
    only: only ?? null,
    verdicts: { aheadUnder: AHEAD_UNDER, behindOver: BEHIND_OVER },
    rows,
    runs: runs.map(({ round, page: opened, grid, seconds: took, notes }) => ({
      round,
      page: opened,
      grid,
      seconds: Math.round(took * 10) / 10,
      notes,
    })),
  };
  writeFileSync(data, await tidy(JSON.stringify(kept), data));
  return { page, data };
}

/**
 * The steps of a page, run in the order written: each asks the page for one reading and puts what it read under a row of the
 * results. Every call into the page has a time cap, and a page that drew no rows fills its rows with nothing.
 */

/** How long a grid may take to draw its first rows, and a list to show rows after a move, in milliseconds. */
const DRAW_CAP = 60_000;
const ROWS_CAP = 10_000;
/** What a call into the page is allowed over the cap the page itself keeps. */
const SLACK = 5000;
/** How long a server's list is left alone before its requests are counted, so one sent late is counted too. */
const SETTLE = 300;

const sum = (numbers) => numbers.reduce((total, each) => total + each, 0);

/**
 * One scroll, measured twice. The first pass only scrolls, and Chromium's own counters around it give the processor time of a
 * frame: every task of the main thread, and of that the script and the layout with the style it follows. The second pass stops
 * after every painted frame to read what the frame shows.
 */
export async function scrollPass(page, axis, px, frames = 60, capMs = 2000) {
  const before = await page.metrics();
  const pass = await page.call(60_000, 'scroll', axis, px, frames, capMs);
  const after = await page.metrics();
  if (!before || !pass || !after) return null;
  if (pass.moved < 1) {
    page.notes.push(`the grid did not scroll along ${axis}`);
    return null;
  }
  const each = (name) => ((after[name] - before[name]) * 1000) / pass.frames;
  const seen = await page.call(60_000, 'blanks', axis, px, Math.ceil(frames / 2), capMs);
  return {
    cpu: each('TaskDuration'),
    script: each('ScriptDuration'),
    layout: each('LayoutDuration') + each('RecalcStyleDuration'),
    frame: pass.p50,
    frames: pass.frames,
    blank: seen ? seen.share * 100 : null,
    elements: seen ? seen.elements : null,
  };
}

/** Runs a page's steps and answers what each row read. `api` is the test server, whose requests a server's list is read by. */
export async function runSteps(page, steps, api) {
  const values = {};
  const put = (row, read) => {
    values[row] = { ...(values[row] ?? {}), ...read };
  };
  const home = () => page.call(ROWS_CAP + SLACK, 'home', ROWS_CAP);
  const settle = () => page.wait(SETTLE);
  /** Says where the grid stands when a reading found no rows, so "no answer" in the results has its reason beside it. */
  const lost = async (what) => {
    const seen = await page.call(10_000, 'look');
    if (!seen) return;
    const px = (value) => `${Math.round(value).toLocaleString('en-US')} px`;
    const drawn =
      seen.drawn === 0
        ? 'no loaded row drawn'
        : `${seen.drawn} loaded rows drawn, numbers ${seen.first} to ${seen.last}, ${seen.away === 0 ? 'some in the viewport' : `the nearest ${px(Math.abs(seen.away))} ${seen.away < 0 ? 'above' : 'below'} the viewport`}`;
    const spacers = seen.spacers.length > 0 ? `; spacer rows ${seen.spacers.map(px).join(' and ')}` : '';
    page.notes.push(
      `${what}: scrolled to ${px(seen.at)} of ${px(seen.of)}; ${drawn}; ${seen.held.toLocaleString('en-US')} rows held${spacers}`,
    );
  };
  /** The requests since the last reset: how many, and the server's own work on them. */
  const asked = () => {
    if (api.log.some((request) => request.failed)) page.notes.push('the server refused a request');
    return { requests: api.log.length, server: sum(api.log.map((request) => request.ms)) };
  };

  api.reset();
  const heapBefore = steps.some(({ step }) => step === 'memory' || step === 'blocks') ? await page.heap() : null;
  const drawn = await page.call(DRAW_CAP + SLACK, 'mount', DRAW_CAP);
  if (drawn === null && !page.hung()) page.notes.push(`no rows were painted in ${DRAW_CAP / 1000} s`);

  for (const each of steps) {
    if (drawn === null || page.hung()) {
      put(each.row, {});
      continue;
    }
    switch (each.step) {
      case 'draw':
        put(each.row, { ms: drawn });
        break;
      case 'memory': {
        const heap = await page.heap();
        put(each.row, { mb: heap === null || heapBefore === null ? null : heap - heapBefore });
        break;
      }
      case 'scroll': {
        await home();
        const read = await scrollPass(page, each.axis, each.px);
        if (read && read.blank >= 50) await lost(`after a scroll of ${each.px} px a frame along ${each.axis}`);
        put(each.row, read ?? {});
        break;
      }
      case 'drift': {
        const read = await page.call(60_000, 'drift', each.px ?? 96, each.frames ?? 40, ROWS_CAP);
        if (read && read.share > 0) {
          const share = (value) => `${Math.round(value * 100)}%`;
          page.notes.push(
            `a row was out of place in ${share(read.up)} of the frames on the way up and ${share(read.down)} on the way down`,
          );
        }
        put(each.row, { jumps: read ? read.share * 100 : null, farthest: read ? read.worst : null });
        break;
      }
      case 'jump': {
        const read = await page.call(ROWS_CAP + SLACK, 'jump', each.where, ROWS_CAP);
        if (read && read.ms === null) await lost(`a jump to the ${each.where}`);
        put(each.row, { ms: read?.ms ?? null, lands: (each.where === 'end' ? read?.last : read?.top) ?? null });
        break;
      }
      case 'update': {
        await home();
        put(each.row, { ms: await page.call(DRAW_CAP + SLACK, 'update', 100, 9_000_001, DRAW_CAP) });
        break;
      }
      case 'updateAll': {
        await home();
        put(each.row, { ms: await page.call(DRAW_CAP + SLACK, 'updateAll', 1000, 8_000_001, DRAW_CAP) });
        break;
      }
      case 'stream': {
        await home();
        await page.call(60_000, 'streamReady', each.rate, each.seconds ?? 2);
        const before = await page.metrics();
        const run = await page.call(120_000, 'stream');
        const after = await page.metrics();
        const late = run ? await page.call(ROWS_CAP + SLACK, 'seen', 1, 'amount', run.last, ROWS_CAP) : null;
        if (!before || !run || !after) {
          put(each.row, {});
          break;
        }
        const frame = (name) => ((after[name] - before[name]) * 1000) / run.frames;
        put(each.row, {
          cpu: frame('TaskDuration'),
          script: frame('ScriptDuration'),
          layout: frame('LayoutDuration') + frame('RecalcStyleDuration'),
          rate: run.sent / run.seconds,
          late,
          frames: run.frames,
        });
        break;
      }
      case 'sort': {
        await home();
        put(each.row, { ms: await page.call(DRAW_CAP + SLACK, 'sort', each.column, 'desc', DRAW_CAP) });
        break;
      }
      case 'filter': {
        await home();
        put(each.row, { ms: await page.call(DRAW_CAP + SLACK, 'filter', each.column, each.text, DRAW_CAP) });
        break;
      }
      case 'toRow': {
        await settle();
        api.reset();
        const read = await page.call(ROWS_CAP + SLACK, 'toRow', each.index, ROWS_CAP);
        await settle();
        put(each.row, { ms: read?.ms ?? null, lands: read?.top ?? null, requests: asked().requests });
        break;
      }
      case 'drag': {
        await home();
        await settle();
        api.reset();
        const read = await page.call(2 * ROWS_CAP + SLACK, 'drag', each.index, each.steps, ROWS_CAP);
        await settle();
        put(each.row, {
          drag: read ? read.spent / 1000 : null,
          ms: read?.ms ?? null,
          lands: read?.top ?? null,
          requests: asked().requests,
        });
        break;
      }
      case 'walk': {
        await home();
        await settle();
        api.reset();
        const read = await page.call(120_000, 'walk', each.px, each.frames);
        await settle();
        put(each.row, { holes: read ? read.share * 100 : null, requests: asked().requests });
        break;
      }
      case 'serverSort':
      case 'serverFilter': {
        await home();
        await settle();
        api.reset();
        const ms =
          each.step === 'serverSort'
            ? await page.call(DRAW_CAP + SLACK, 'sort', each.column, 'desc', DRAW_CAP)
            : await page.call(DRAW_CAP + SLACK, 'filter', each.column, each.text, DRAW_CAP);
        await settle();
        const { requests, server } = asked();
        put(each.row, { ms: ms === null ? null : Math.max(0, ms - server), whole: ms, server, requests });
        break;
      }
      case 'blocks': {
        const read = await page.call(each.count * 3500, 'blocks', each.count, each.size, 3000);
        const heap = await page.heap();
        if (read?.stalled) page.notes.push(`${read.stalled} of ${each.count} blocks showed no rows in 3 s`);
        put(each.row, { mb: heap === null || heapBefore === null ? null : heap - heapBefore, kept: read?.kept ?? null });
        break;
      }
      case 'pages': {
        const read = await page.call(2 * ROWS_CAP + SLACK, 'pages', each.want, each.size, 2 * ROWS_CAP);
        await settle();
        if (read && (read.last ?? 0) < each.want) page.notes.push(`reached row ${read.last ?? 0} of ${each.want}`);
        put(each.row, { requests: asked().requests, twice: read?.twice ?? null, held: read?.held ?? null, took: read?.ms ?? null });
        break;
      }
      default:
        throw new Error(`no step is called ${each.step}`);
    }
  }
  return values;
}

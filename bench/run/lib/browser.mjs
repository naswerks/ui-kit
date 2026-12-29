/**
 * The browser side of a run: a server for the built app, Chromium, and one page for each reading, every call into it under a time
 * cap.
 */
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import { extname, join } from 'node:path';
import { clearTimeout, setTimeout } from 'node:timers';
import { URL, URLSearchParams } from 'node:url';
import { chromium } from 'playwright';

const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };

/** Serves a built app's folder on a free port; any path that is no file answers the app's page. */
export function serve(folder) {
  return new Promise((ready) => {
    const server = http.createServer((request, response) => {
      const asked = join(folder, decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname));
      const file = asked.startsWith(folder) && existsSync(asked) && statSync(asked).isFile() ? asked : join(folder, 'index.html');
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
      createReadStream(file).pipe(response);
    });
    server.listen(0, () => ready({ url: `http://localhost:${server.address().port}/`, close: () => server.close() }));
  });
}

/**
 * Settles with what a promise settles with, or says it ran out of time: `{ value }`, `{ error }` or `{ late: true }`. Nothing the
 * runner waits for is waited for without it.
 */
export function capped(promise, ms) {
  return new Promise((done) => {
    const timer = setTimeout(() => done({ late: true }), ms);
    promise
      .then(
        (value) => done({ value }),
        (error) => done({ error }),
      )
      .finally(() => clearTimeout(timer));
  });
}

/**
 * Chromium as a person's browser runs it, with a garbage collection the runner can force and exact heap sizes. Playwright's full
 * Chromium is used where it is installed, its headless shell otherwise.
 */
async function launch() {
  const args = ['--js-flags=--expose-gc', '--enable-precise-memory-info'];
  try {
    return await chromium.launch({ channel: 'chromium', args });
  } catch {
    return chromium.launch({ args });
  }
}

/**
 * Opens the app on one case in a browser of its own and answers the page's handle: `call` runs one of the page's readings under a
 * cap, `metrics` reads Chromium's own counters, `heap` the JavaScript heap and the buffers of its arrays after a forced collection, in MB.
 *
 * Once a reading runs out of time the page is taken for hung: every later reading answers `null` at once, so one stuck page costs
 * one cap and no more.
 */
export async function openPage(site, query) {
  const browser = await launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const notes = [];
  page.on('pageerror', (error) => notes.push(`page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') notes.push(`console: ${message.text()}`);
  });
  let hung = false;
  const within = async (what, promise, ms) => {
    if (hung) {
      // Asked of a page that is gone, it fails by itself: nobody waits for it, and its failure is nobody's to hear.
      promise.catch(() => undefined);
      return null;
    }
    const result = await capped(promise, ms);
    if (result.late) {
      hung = true;
      notes.push(`${what} gave no answer in ${Math.round(ms / 1000)} s`);
      return null;
    }
    if (result.error) {
      notes.push(`${what}: ${String(result.error.message ?? result.error).split('\n')[0]}`);
      return null;
    }
    return result.value;
  };

  const loaded = page
    .goto(`${site}?${new URLSearchParams(query)}`)
    .then(() => page.waitForFunction(() => 'bench' in globalThis, null, { timeout: 80_000 }));
  await within('the page', loaded, 90_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const counters = async () =>
    Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]));
  // The heap alone leaves out what a typed array holds, which is kept beside it: both are counted.
  const collected = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { usedSize, backingStorageSize = 0 } = await cdp.send('Runtime.getHeapUsage');
    return (usedSize + backingStorageSize) / 2 ** 20;
  };

  return {
    notes,
    version: browser.version(),
    hung: () => hung,
    call: (ms, method, ...args) =>
      within(
        method,
        page.evaluate(([name, given]) => globalThis.bench[name](...given), [method, args]),
        ms,
      ),
    metrics: () => within('the counters', counters(), 20_000),
    heap: () => within('the heap', collected(), 30_000),
    wait: (ms) => page.waitForTimeout(ms),
    close: () => capped(browser.close(), 15_000),
  };
}

/** The facts of a run: the versions, the machine, the browser and the day. */
import { readFileSync } from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { bench } from './paths.mjs';
import { plain } from './plain.mjs';

const versionOf = (name) => JSON.parse(readFileSync(join(bench, 'node_modules', name, 'package.json'), 'utf8')).version;

export function factsOf(kit, browser, enterprise = false) {
  const processors = os.cpus();
  return {
    date: new Date().toISOString().slice(0, 10),
    kit: `@naswerks/ui-kit ${kit.version}, from ${kit.from}`,
    agGrid: enterprise
      ? `ag-grid-enterprise ${versionOf('ag-grid-enterprise')} beside ag-grid-community ${versionOf('ag-grid-community')}, ag-grid-angular ${versionOf('ag-grid-angular')}; a server's list by its server-side row model`
      : `ag-grid-community ${versionOf('ag-grid-community')}, ag-grid-angular ${versionOf('ag-grid-angular')}`,
    angular: versionOf('@angular/core'),
    browser: plain(`Chromium ${browser}`),
    playwright: versionOf('playwright'),
    node: process.version,
    machine: plain(
      `${processors[0]?.model ?? 'unknown processor'}, ${processors.length} cores, ${Math.round(os.totalmem() / 2 ** 30)} GB, ${os.platform()} ${os.release()} ${os.arch()}`,
    ),
  };
}

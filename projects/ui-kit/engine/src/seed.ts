import { dataVizHues } from './palette';
import type { NasThemeDefinition } from './theme';

// The seeds a theme's block declares, by custom property, in the order the seed writer writes them: the ground, the brand roles
// (each offset and dark content side only where the role has one), the statuses, the data-viz ranks and hues, and the soft flag.
/** Returns the CSS variables of a theme. */
export function themeSeeds(theme: NasThemeDefinition): Readonly<Record<string, number>> {
  const seeds: Record<string, number> = { '--nas-t-ground-h': theme.ground.h, '--nas-t-ground-c': theme.ground.c };
  for (const role of ['voice', 'second', 'spark'] as const) {
    const r = theme[role];
    seeds[`--nas-t-${role}-h`] = r.h;
    seeds[`--nas-t-${role}-c`] = r.c;
    if (r.dl !== undefined) seeds[`--nas-t-${role}-dl`] = r.dl;
    if (r.on === 'dark') seeds[`--nas-t-${role}-on`] = 0;
  }
  for (const status of ['error', 'warning', 'success', 'info'] as const) {
    seeds[`--nas-t-${status}-h`] = theme.status[status].h;
    seeds[`--nas-t-${status}-c`] = theme.status[status].c;
  }
  if (theme.ranks.length !== 8) throw new Error(`${theme.id}: a theme carries eight data-viz ranks, not ${theme.ranks.length}`);
  theme.ranks.forEach((rank, i) => (seeds[`--nas-t-dv${i + 1}-r`] = rank));
  dataVizHues(theme).forEach((h, i) => (seeds[`--nas-t-dv${i + 4}-h`] = h));
  if (theme.soft) seeds['--nas-t-soft'] = 1;
  return seeds;
}

// A theme's CSS seed: its `[data-theme="nas-x"]` block, the numbers `styles/engine.css` composes every color from. A host writes
// its theme once, as its registration, and commits the block this returns in its own stylesheet, so a first paint needs no
// script; `runGates(theme, { css })` refuses a committed block that differs from it.
/** Returns the CSS of a theme, to save in your stylesheet. */
export function themeSeedCss(theme: NasThemeDefinition): string {
  const lines = Object.entries(themeSeeds(theme)).map(([name, value]) => `  ${name}: ${value};`);
  return `[data-theme="${theme.id}"] {\n${lines.join('\n')}\n}\n`;
}

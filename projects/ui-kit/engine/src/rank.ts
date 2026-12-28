import { contrast, deltaE, deltaEUnder, NAS_RENDERINGS } from './color';
import { derivePalette } from './palette';
import { NAS_GATE_FLOORS, type NasOklch } from './schemes';
import { themeModes, type NasThemeDefinition } from './theme';

/** The result: the `ranks` to copy into your theme, and the `ratio`. */
export interface NasDataVizRanks {
  readonly ranks: readonly number[];
  readonly ratio: number;
}

/** Every order of 0 to 4: the first five slots take five distinct lightnesses, so the color-blind-checked slots stay apart. */
function orders(items: readonly number[]): number[][] {
  return items.length <= 1
    ? [[...items]]
    : items.flatMap((x, i) => orders([...items.slice(0, i), ...items.slice(i + 1)]).map((p) => [x, ...p]));
}

// The data-viz ranks for a theme, by exhaustive search: every order of 0 to 4 for slots 1 to 5, times every triple of 0 to 4 for
// slots 6 to 8 (15,000 vectors), keeping the one whose smallest `data-viz` ratio, over every scheme the theme renders and both renderings,
// is largest: each pair's ΔE over its floor, each color-blind pair's over its floor, each mark's contrast on base-100 over its
// floor. The first maximum in that order wins, so the answer is the same on every run. A ratio of 1 or more passes `data-viz`.
/**
 * Finds the lightness for each chart color that makes them easiest to tell apart. If `ratio` is 1 or more, the theme passes the
 * `data-viz` check.
 */
export function rankDataViz(theme: NasThemeDefinition): NasDataVizRanks {
  // Each scheme's fixed inputs: base-100, and each slot's color at rank 0 and at rank 4, from which any rank's is a step.
  const contexts = themeModes(theme).map((scheme) => {
    const low = derivePalette({ ...theme, ranks: [0, 0, 0, 0, 0, 0, 0, 0] }, scheme);
    const high = derivePalette({ ...theme, ranks: [4, 4, 4, 4, 4, 4, 4, 4] }, scheme);
    return { base: low.base100, low: low.dv, high: high.dv };
  });
  const colorAt = (low: NasOklch, high: NasOklch, rank: number): NasOklch => [low[0] + ((high[0] - low[0]) * rank) / 4, low[1], low[2]];
  const score = (ranks: readonly number[], bar: number): number => {
    let worst = Infinity;
    for (const { base, low, high } of contexts) {
      const dv = ranks.map((r, i) => colorAt(low[i]!, high[i]!, r));
      for (const r of NAS_RENDERINGS) {
        for (let i = 0; i < 8; i++) {
          worst = Math.min(worst, contrast(dv[i]!, base, r) / NAS_GATE_FLOORS.dvMark);
          for (let j = i + 1; j < 8; j++) worst = Math.min(worst, deltaE(dv[i]!, dv[j]!, r) / NAS_GATE_FLOORS.dvPair);
        }
        for (const cvd of ['protan', 'deutan'] as const) {
          for (let i = 0; i < 5; i++)
            for (let j = i + 1; j < 5; j++) worst = Math.min(worst, deltaEUnder(cvd, dv[i]!, dv[j]!, r) / NAS_GATE_FLOORS.dvCvd);
        }
        if (worst <= bar) return worst;
      }
    }
    return worst;
  };
  const triples: number[][] = [];
  for (const a of [0, 1, 2, 3, 4]) for (const b of [0, 1, 2, 3, 4]) for (const c of [0, 1, 2, 3, 4]) triples.push([a, b, c]);
  let best: readonly number[] = [];
  let bestScore = -Infinity;
  for (const head of orders([0, 1, 2, 3, 4])) {
    for (const tail of triples) {
      const ranks = [...head, ...tail];
      const s = score(ranks, bestScore);
      if (s > bestScore) {
        bestScore = s;
        best = ranks;
      }
    }
  }
  return { ranks: best, ratio: bestScore };
}

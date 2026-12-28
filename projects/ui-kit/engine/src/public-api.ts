/*
 * @naswerks/ui-kit/engine — the theme engine's arithmetic, with no Angular import, so a plain Node script loads it: the schemes'
 * numbers, a theme's registration and its derivation, the seed writer, the gates' measures and their runner, the data-viz rank
 * search, the reader of a stylesheet's computed colors, the runner over a plain daisyUI theme, and the example theme.
 */

export {
  NAS_CONTENT_DARK,
  NAS_CONTENT_LIGHT,
  NAS_DATA_VIZ,
  NAS_DATA_VIZ_BANDS,
  NAS_DATA_VIZ_SOFT_BANDS,
  NAS_GATE_FLOORS,
  NAS_SCHEME_ANCHORS,
  NAS_SCHEME_NAMES,
  NAS_SCHEMES,
  NAS_SOFT_LADDER,
  type NasBrandRole,
  type NasOklch,
  type NasScheme,
  type NasSchemeAnchors,
  type NasSoftLadder,
  type NasStatusRole,
} from './schemes';
export {
  effectiveScheme,
  isEngineTheme,
  themeModes,
  type NasEngineThemeId,
  type NasHueSeed,
  type NasRoleSeed,
  type NasThemeDefinition,
  type NasThemeId,
} from './theme';
export { cssAnchors, dataVizHues, derivePalette, oklchCss, type NasPalette } from './palette';
export { themeSeedCss, themeSeeds } from './seed';
export {
  NAS_CVD,
  NAS_RENDERINGS,
  contrast,
  deltaE,
  deltaEUnder,
  mixInOklab,
  oklchToOklab,
  rendered,
  type NasRendering,
  type NasTriple,
} from './color';
export {
  gateColorBlind,
  gateContrast,
  gateDataViz,
  gateHierarchy,
  gateMirror,
  gateSeparation,
  gateSoftEdges,
  measureGates,
  paletteTokens,
  runGates,
  type NasGateFinding,
  type NasGateOptions,
} from './gates';
export { rankDataViz, type NasDataVizRanks } from './rank';
export { NAS_COMPOSED_TOKENS, NAS_SOFT_TOKENS, engineColorScheme, engineTokens, type NasTokenContext } from './tokens';
export {
  NAS_INK_ROLES,
  NAS_INK_SHARE,
  checkPlainTheme,
  plainThemeColors,
  type NasInkRole,
  type NasPlainThemeColors,
  type NasPlainThemeFinding,
} from './plain';
export { NAS_EXAMPLE_THEME } from './example-theme';

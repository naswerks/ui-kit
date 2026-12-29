/*
 * @naswerks/ui-kit/core — what every part shares: the kit's settings and their provider, the ids, the glyphs, the test ids, the
 * formatters, the screen signals, and the tokens a form control and its field meet on.
 */
export {
  NAS_UI_KIT,
  injectWords as ɵinjectWords,
  provideUiKit,
  uiKitDefaults,
  type NasBehavior,
  type NasFormats,
  type NasGivenWords,
  type NasGlyphRegistration,
  type NasGlyphDrawing,
  type NasGlyphPath,
  type NasGlyphValue,
  type NasLooks,
  type NasToastPosition,
  type NasTooltipMode,
  type NasUiKit,
  type NasUiKitOptions,
  type NasWords,
} from './ui-kit/ui-kit';
export { NasIds } from './ids/ids';
export { NasGlyph } from './glyph/glyph';
export { NAS_GLYPHS, type NasGlyphName } from './glyph/glyphs';
export { NasTestId, testIdKey, testIdOf } from './test-id/test-id';
export { injectMovesMenu as ɵinjectMovesMenu, type Move as ɵMove, type MovesMenu as ɵMovesMenu } from './moves-menu/moves-menu';
export { NasAriaIds, addAriaIds, removeAriaIds, type NasAriaIdList } from './aria-ids/aria-ids';
export { NAS_VALUE_CONTROL, type NasValueControl } from './value-control/value-control';
export {
  NAS_FIELD_CONTROL,
  NasFieldFrames,
  type NasFieldControl,
  type NasFieldError,
  type NasFieldFrame,
  type NasFieldStatus,
} from './field-control/field-control';
export {
  ageOf,
  zoneless as ɵzoneless,
  EN_UNITS as ɵEN_UNITS,
  formatBytes,
  formatCount,
  formatDurationMs,
  formatMicroseconds,
  formatMilliseconds,
  formatPercent,
  momentOf as ɵmomentOf,
  type NasNumberFormat,
  type NasUnitWords,
} from './formats/formats';
export { isComposing as ɵisComposing } from './composing/composing';
export { openDialog as ɵopenDialog } from './open-dialog/open-dialog';
export { injectLayer as ɵinjectLayer, injectMenuLayer as ɵinjectMenuLayer, type LayerEnd as ɵLayerEnd } from './layers/layers';
export { injectCoarsePointer, injectMinWidth, injectShortScreen } from './screen/screen';

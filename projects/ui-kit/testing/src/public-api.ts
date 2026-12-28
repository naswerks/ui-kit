/*
 * @naswerks/ui-kit/testing — for a host's own specs: the drivers that use the pickers as a person does, the fake screen the
 * screen signals read in jsdom, and the stand-ins for what jsdom lacks. Never in a production build.
 */
export { installJsdomStandIns } from './stand-ins';
export { NAS_KEY, pressKey } from './keys';
export { openPopover, onPage } from './popover';
export {
  openSelect,
  pickInSelect,
  selectRows,
  selectState,
  selectStateOf,
  selectedLabel,
  type NasSelectRow,
  type NasSelectState,
} from './select';
export {
  multiSelectChips,
  multiSelectRows,
  openMultiSelect,
  removeFromMultiSelect,
  toggleInMultiSelect,
  type NasMultiSelectRow,
} from './multi-select';
export { NAS_DESKTOP, NAS_LANDSCAPE, NAS_PHONE, fakeScreen, type NasFakeScreen, type NasScreenShape } from './screen';

/*
 * @naswerks/ui-kit/table/source — a table's source: the rows of one list and everything a table draws about them, fed by the
 * host's own load, a load for rows the page already holds, the directive that hands the source to the parts inside the page's
 * table, and a table's view as one value to save. Each table part is an entry of its own, so a source kept in a service that an eager page reads never brings a part into
 * the first load. Nothing here imports the CDK or @angular/aria.
 */
export { localRows } from './local-rows';
export {
  NasTableSource,
  tableSource,
  type NasTableAnswer,
  type NasTableMode,
  type NasTableOptions,
  type NasTableQuestion,
  type NasTableRequest,
  type NasTableSelection,
  type NasTableSortKey,
  type NasTableStateArm,
  type NasTableTailArm,
  type NasTableTargets,
} from './table-source';
export { NasTable, type NasTableList } from './table';
export {
  tableView,
  type NasColumnView,
  type NasTableQuestions,
  type NasTableView,
  type NasTableViewOptions,
  type NasTableViewValue,
} from './table-view';

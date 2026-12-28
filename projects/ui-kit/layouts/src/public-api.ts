/*
 * @naswerks/ui-kit/layouts — the page frames and the page state: a list page, a settings page, a page that says one thing, a report,
 * a record editor, a dashboard and a wizard; the one part that draws a data page's states; and the guard against leaving unsaved work. Nothing here imports the CDK or @angular/aria.
 */
export { NasListFrame } from './list-frame';
export { NasSettingsFrame } from './settings-frame';
export { NasMessageFrame } from './message-frame';
export { NasPageState, pageStateOf, type NasPageStateArm, type NasPageStateFacts } from './page-state';
export { NasReportFrame } from './report-frame';
export { NasEditorFrame, type NasFrameSection, type NasSaveState } from './editor-frame';
export { NasDashboardFrame } from './dashboard-frame';
export { NasWizardFrame, type NasWizardStep } from './wizard-frame';
export { confirmLeave, injectLeaveGuard, type NasLeaveGuard, type NasLeaveGuardOptions, type NasLeavePage } from './leave-guard';

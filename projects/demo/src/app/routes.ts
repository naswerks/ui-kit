import type { Routes } from '@angular/router';
import { NAS_EXAMPLES } from '@naswerks/ui-kit/examples';
import { AlertsLab } from './alerts-lab';
import { ClassesLab } from './classes-lab';
import { DockLab } from './dock-lab';
import { FloatingPage } from './floating-page';
import { FollowPage } from './follow-page';
import { HooksPage } from './hooks-page';
import { PartPage } from './part-page';
import { LayersLab } from './layers-lab';
import { PickersLab } from './pickers-lab';
import { PicturePage } from './picture/picture-page';
import { ScrollerLab } from './table-lab/scroller-lab';
import { ShellLab } from './shell-lab/shell-lab';
import { ShellLabPage } from './shell-lab/shell-lab-page';
import { ShellLabReport } from './shell-lab/shell-lab-report';
import { TableAnywherePage } from './table-lab/table-anywhere-page';
import { TableGroupedLongPage } from './table-lab/table-grouped-long-page';
import { TableMatchingPage } from './table-lab/table-matching-page';
import { TablePermissionsPage } from './table-lab/table-permissions-page';
import { TablePlainPage } from './table-lab/table-plain-page';
import { TableWidePage } from './table-lab/table-wide-page';
import { TableWorkingPage } from './table-lab/table-working-page';
import { ThemesPage } from './themes-page';
import { RecordEditorPage } from './record-editor/record-editor-page';
import { TooltipPage } from './tooltip-page';
import { WizardLabPage } from './wizard-lab/wizard-lab-page';
import { confirmLeave } from '@naswerks/ui-kit/layouts';

/**
 * One page per part, named by the part's id, the test hooks' page, the theme scopes' page, the four table screens, the wide table, the record editor,
 * the wizard lab, whose route guards its leaving, the README's picture, and the labs that put several parts in one place (a toast over the dock and the
 * shell around routed pages among them) or show what the sheets do to daisyUI's classes.
 */
export const DEMO_ROUTES: Routes = [
  ...NAS_EXAMPLES.map((entry) => ({ path: entry.id, component: PartPage, data: { part: entry.id }, title: entry.id })),
  { path: 'test-hooks', component: HooksPage, title: 'test-hooks' },
  { path: 'follow-lab', component: FollowPage, title: 'follow-lab' },
  { path: 'floating-lab', component: FloatingPage, title: 'floating-lab' },
  { path: 'alerts-lab', component: AlertsLab, title: 'alerts-lab' },
  { path: 'tooltip-lab', component: TooltipPage, title: 'tooltip-lab' },
  { path: 'dock-lab', component: DockLab, title: 'dock-lab' },
  { path: 'pickers-lab', component: PickersLab, title: 'pickers-lab' },
  { path: 'layers-lab', component: LayersLab, title: 'layers-lab' },
  { path: 'classes-lab', component: ClassesLab, title: 'classes-lab' },
  {
    path: 'shell-lab',
    component: ShellLab,
    title: 'shell-lab',
    children: [
      { path: 'long', component: ShellLabPage, data: { lines: 120 } },
      { path: 'late', component: ShellLabPage, data: { lines: 120, wait: 400 } },
      { path: 'short', component: ShellLabPage, data: { lines: 60 } },
      { path: 'report', component: ShellLabReport },
      { path: 'notes', component: ShellLabPage, data: { lines: 10 } },
    ],
  },
  { path: 'picture', component: PicturePage, title: 'picture' },
  { path: 'themes', component: ThemesPage, title: 'themes' },
  { path: 'table-plain', component: TablePlainPage, title: 'table-plain' },
  { path: 'table-working', component: TableWorkingPage, title: 'table-working' },
  { path: 'table-permissions', component: TablePermissionsPage, title: 'table-permissions' },
  { path: 'table-matching', component: TableMatchingPage, title: 'table-matching' },
  { path: 'table-anywhere', component: TableAnywherePage, title: 'table-anywhere' },
  { path: 'table-grouped-long', component: TableGroupedLongPage, title: 'table-grouped-long' },
  { path: 'table-wide', component: TableWidePage, title: 'table-wide' },
  { path: 'scroller-lab', component: ScrollerLab, title: 'scroller-lab' },
  { path: 'record-editor', component: RecordEditorPage, title: 'record-editor' },
  { path: 'wizard-lab', component: WizardLabPage, title: 'wizard-lab', canDeactivate: [confirmLeave] },
  { path: '', pathMatch: 'full', redirectTo: NAS_EXAMPLES[0]!.id },
  { path: '**', redirectTo: NAS_EXAMPLES[0]!.id },
];

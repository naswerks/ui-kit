import {
  NasAlertBanner,
  NasAutoClose,
  NasClickOutside,
  NasGlyph,
  NasCopyButton,
  NasDialog,
  NasSidePanel,
  NasDetailList,
  NasAvatar,
  NasFileDrop,
  NasGrow,
  NasProgress,
  NasSplitter,
  NasSteps,
  NasTabs,
  NasEditableTitle,
  NasEmptyState,
  NasFollowBottom,
  NasIdentityBand,
  NasLoadingSpinner,
  NasModalBand,
  NasPageHeader,
  NasPagination,
  NasRecordView,
  NasTooltip,
  NasTooltipButton,
  NasValue,
} from '@naswerks/ui-kit';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasPopover } from '@naswerks/ui-kit/forms/popover';
import { NasConfigField } from '@naswerks/ui-kit/forms/config-field';
import { NasField } from '@naswerks/ui-kit/forms/field';
import { NasDateRange } from '@naswerks/ui-kit/forms/date-range';
import { NasCalendar } from '@naswerks/ui-kit/forms/calendar';
import { NasMoneyBox } from '@naswerks/ui-kit/forms/money-box';
import { NasNumberBox } from '@naswerks/ui-kit/forms/number-box';
import { NasBulletList } from '@naswerks/ui-kit/forms/bullet-list';
import {
  NasDashboardFrame,
  NasEditorFrame,
  NasListFrame,
  NasMessageFrame,
  NasPageState,
  NasReportFrame,
  NasSettingsFrame,
  NasWizardFrame,
} from '@naswerks/ui-kit/layouts';
import { NasTree } from '@naswerks/ui-kit/lists/tree';
import { NasReorderList } from '@naswerks/ui-kit/lists/reorder';
import { NasFooter, NasMobileMenu, NasNavTree, NasNavbar, NasShell, NasSidebar } from '@naswerks/ui-kit/shell';
import { NasThemeMenu, NasThemeRegion } from '@naswerks/ui-kit/theme';
import { NasExampleAlertDetails } from './components/alert-details';
import { NasExampleFieldOrder } from './components/field-order';
import { NasExampleFieldBeside } from './components/field-beside';
import { NasExampleFieldStates } from './components/field-states';
import { NasExampleListFrameInvoices } from './components/list-frame-invoices';
import { NasExampleListFramePaged } from './components/list-frame-paged';
import { NasExampleListFrameBack } from './components/list-frame-back';
import { NasExampleMenuChoices } from './components/menu-choices';
import { NasExampleMenuContext } from './components/menu-context';
import { NasExampleMultiSelectServer } from './components/multi-select-server';
import { NasExampleSelectServer } from './components/select-server';
import { NasExampleSettingsFrameProfile } from './components/settings-frame-profile';
import { NasExampleConfigFields } from './components/config-fields';
import { NasExampleConfirmDelete } from './components/confirm-delete';
import { NasExampleDialogAnswer } from './components/dialog-answer';
import { NasExampleDialogRename } from './components/dialog-rename';
import { NasExampleComboboxPeople } from './components/combobox-people';
import { NasExampleTabsDocuments } from './components/tabs-documents';
import { NasExampleTabsWrap } from './components/tabs-wrap';
import { NasExampleDateRangeReport } from './components/date-range-report';
import { NasExampleCalendarDay } from './components/calendar-day';
import { NasExampleCalendarLimits } from './components/calendar-limits';
import { NasExampleCalendarPicker } from './components/calendar-picker';
import { NasExampleCalendarRange } from './components/calendar-range';
import { NasExampleDateInputNative } from './components/date-input-native';
import { NasExampleBulletListNotes } from './components/bullet-list-notes';
import { NasExampleTreePermissions } from './components/tree-permissions';
import { NasExampleTreeFolders } from './components/tree-folders';
import { NasExampleTreeActions } from './components/tree-actions';
import { NasExampleReorderListTabs } from './components/reorder-list-tabs';
import { NasExampleReportFrameSales } from './components/report-frame-sales';
import { NasExampleEditorFrameInvoice } from './components/editor-frame-invoice';
import { NasExampleDashboardFrameToday } from './components/dashboard-frame-today';
import { NasExampleWizardFrameProject } from './components/wizard-frame-project';
import { NasExampleGrowAnswer } from './components/grow-answer';
import { NasExampleGrowNotes } from './components/grow-notes';
import { NasExampleIdentityBandOrder } from './components/identity-band-order';
import { NasExampleRecordViewCustomer } from './components/record-view-customer';
import { NasExampleSplitterPanes } from './components/splitter-panes';
import { NasExampleSplitterPresets } from './components/splitter-presets';
import { NasExampleAvatarSizes } from './components/avatar-sizes';
import { NasExampleFileDropAttachments } from './components/file-drop-attachments';
import { NasExampleSidePanelFilters } from './components/side-panel-filters';
import { NasExampleSidePanelRecord } from './components/side-panel-record';
import { NasExampleColumnPinEnds } from './components/column-pin-ends';
import { NasExampleColumnResizeFit } from './components/column-resize-fit';
import { NasExampleFilterChipsRange } from './components/filter-chips-range';
import { NasExampleTableViewSaved } from './components/table-view-saved';
import { NasExampleTreeRowsServer } from './components/tree-rows-server';
import { NasExampleTreeRowsTotals } from './components/tree-rows-totals';
import { NasExampleSidePanelResizable } from './components/side-panel-resizable';
import { NasExampleToastKinds } from './components/toast-kinds';
import { NasExampleDetailsMenu } from './components/details-menu';
import { NasExampleFollowLog } from './components/follow-log';
import { NasExampleFooterLinks } from './components/footer-links';
import { NasExampleMobileMenuSheet } from './components/mobile-menu-sheet';
import { NasExampleNavTreeForms } from './components/nav-tree-forms';
import { NasExampleNavTreeGroups } from './components/nav-tree-groups';
import { NasExampleNavbarSeams } from './components/navbar-seams';
import { NasExampleNumberBoxDecimals } from './components/number-box-decimals';
import { NasExampleNumberBoxRefused } from './components/number-box-refused';
import { NasExampleNumberBoxStepper } from './components/number-box-stepper';
import { NasExamplePopoverCard } from './components/popover-card';
import { NasExampleShellFrame } from './components/shell-frame';
import { NasExampleSidebarFrame } from './components/sidebar-frame';
import { NasExampleThemeMenuRows } from './components/theme-menu-rows';
import { NasExampleTooltipBadge } from './components/tooltip-badge';
import { NasTable } from '@naswerks/ui-kit/table/source';
import { NasColumnSort } from '@naswerks/ui-kit/table/sort';
import { NasTableRow } from '@naswerks/ui-kit/table/row';
import { NasTableState } from '@naswerks/ui-kit/table/state';
import { NasTableScroll } from '@naswerks/ui-kit/table/scroll-area';
import { NasInfiniteScroll } from '@naswerks/ui-kit/table/infinite-scroll';
import { NasVirtualRows } from '@naswerks/ui-kit/table/virtual-rows';
import { NasVirtualColumns } from '@naswerks/ui-kit/table/virtual-columns';
import { NasRowSelect } from '@naswerks/ui-kit/table/select';
import { NasColumnPin } from '@naswerks/ui-kit/table/pin';
import { NasColumnResize } from '@naswerks/ui-kit/table/resize';
import { NasFilterChips } from '@naswerks/ui-kit/table/filters';
import { NasCellError } from '@naswerks/ui-kit/table/cell-error';
import { NasExampleTablePlain } from './components/table-plain';
import { NasExampleTableLocal } from './components/table-local';
import { NasExampleColumnSortNames } from './components/column-sort-names';
import { NasExampleTableRowOpen } from './components/table-row-open';
import { NasExampleTableRowPlain } from './components/table-row-plain';
import { NasExampleTableStateKinds } from './components/table-state-kinds';
import { NasExampleTableScrollSticky } from './components/table-scroll-sticky';
import { NasExampleInfiniteScrollAppend } from './components/infinite-scroll-append';
import { NasExampleVirtualRowsThousands } from './components/virtual-rows-thousands';
import { NasExampleVirtualRowsGroups } from './components/virtual-rows-groups';
import { NasExampleVirtualColumnsWide } from './components/virtual-columns-wide';
import { NasExampleTableBlocks } from './components/table-blocks';
import { NasExampleGuideTablePerformanceRows } from './components/guide-table-performance-rows';
import { NasExampleGuideTablePerformanceColumns } from './components/guide-table-performance-columns';
import { NasExampleGuideTablePerformanceStream } from './components/guide-table-performance-stream';
import { NasExampleRowSelectPicks } from './components/row-select-picks';
import { NasExampleColumnPinWide } from './components/column-pin-wide';
import { NasExampleColumnResizeWidths } from './components/column-resize-widths';
import { NasExampleFilterChipsColumns } from './components/filter-chips-columns';
import { NasExampleCellErrorReadings } from './components/cell-error-readings';
import { NasExampleTreeRowsFolders } from './components/tree-rows-folders';
import { NasExampleTreeRowsGroups } from './components/tree-rows-groups';
import { NasExampleColumnsReadings } from './components/columns-readings';
import { NasExamplePageHeaderActions } from './components/page-header-actions';
import { NasExampleClickOutsidePanel } from './components/click-outside-panel';
import { NasExampleGlyphNames } from './components/glyph-names';
import { NasExampleThemeRegionDark } from './components/theme-region-dark';
import { NasExampleClassAlertStatuses } from './components/class-alert-statuses';
import { NasExampleClassBadgeRoles } from './components/class-badge-roles';
import { NasExampleClassButtonRoles } from './components/class-button-roles';
import { NasExampleClassCardTable } from './components/class-card-table';
import { NasExampleClassCheckboxStates } from './components/class-checkbox-states';
import { NasExampleClassInputFamily } from './components/class-input-family';
import { NasExampleClassLinkRoles } from './components/class-link-roles';
import { NasExampleClassModalSheet } from './components/class-modal-sheet';
import { NasExampleClassRadioSet } from './components/class-radio-set';
import { NasExampleClassStatFigures } from './components/class-stat-figures';
import { NasExampleClassTabRow } from './components/class-tab-row';
import { NasExampleClassTableHeader } from './components/class-table-header';
import { NasExampleClassToggleSettings } from './components/class-toggle-settings';
import { NasExampleClassAccordionFaq } from './components/class-accordion-faq';
import { NasExampleClassBreadcrumbsTrail } from './components/class-breadcrumbs-trail';
import { NasExampleClassButtonGroup } from './components/class-button-group';
import { NasExampleClassButtonLoading } from './components/class-button-loading';
import { NasExampleClassButtonToggle } from './components/class-button-toggle';
import { NasExampleClassFileInput } from './components/class-file-input';
import { NasExampleClassInputCode } from './components/class-input-code';
import { NasExampleClassInputPassword } from './components/class-input-password';
import { NasExampleClassInputSlider } from './components/class-input-slider';
import { NasExampleClassRadioSegmented } from './components/class-radio-segmented';
import { NasExampleClassSkeletonLines } from './components/class-skeleton-lines';
import type { NasExampleEntry } from './example';
import { NasExampleGuideFormsFields } from './components/guide-forms-fields';
import { NasExampleGuideFormsFirstError } from './components/guide-forms-first-error';
import { NasExampleGuideFormsCheckboxes } from './components/guide-forms-checkboxes';
import { NasExampleGuideFormsRadios } from './components/guide-forms-radios';
import { NasExampleGuideFormsAffixes } from './components/guide-forms-affixes';
import { NasExampleGuideTablesPeople } from './components/guide-tables-people';
import { NasExampleGuideTablesPageSize } from './components/guide-tables-page-size';
import { NasExampleGuideTablesColumns } from './components/guide-tables-columns';
import { NasExampleGuideTablesCsv } from './components/guide-tables-csv';
import { NasExampleGuideRecipesDialog } from './components/guide-recipes-dialog';
import { NasExampleGuideRecipesConfirm } from './components/guide-recipes-confirm';
import { NasExampleGuideRecipesCompact } from './components/guide-recipes-compact';
import { NasExampleGuideRecipesDisabled } from './components/guide-recipes-disabled';
import { NasExampleGuideRecipesFormError } from './components/guide-recipes-form-error';
import { NasExampleGuideRecipesPanel } from './components/guide-recipes-panel';
import { NasExampleGuideRecipesLinks } from './components/guide-recipes-links';
import { NasExampleGuideTablesColumnMenu } from './components/guide-tables-column-menu';
import { NasExampleGuideTablesMoveRows } from './components/guide-tables-move-rows';
import { NasExampleDateInputDatetime } from './components/date-input-datetime';
import { SOURCES } from './sources.generated';

const MARKUP = { kind: 'markup' } as const;

/** All the examples, grouped by component. */
export const NAS_EXAMPLES: readonly NasExampleEntry[] = [
  {
    id: 'alert-banner',
    component: NasAlertBanner,
    description: 'A message banner with a glyph per kind (error, warning, info) and an optional retry.',
    examples: [
      {
        id: 'alert-banner-error',
        name: 'error',
        caption: 'The color, the icon and the text all show that it failed.',
        inputs: { message: 'The source could not be reached.', kind: 'error' },
        poster: MARKUP,
        source: SOURCES['alert-banner-error']!,
      },
      {
        id: 'alert-banner-warning',
        name: 'warning',
        caption: 'The same banner for something that may go wrong.',
        inputs: { message: 'Your account has no role here.', kind: 'warning' },
        poster: MARKUP,
        source: SOURCES['alert-banner-warning']!,
      },
      {
        id: 'alert-banner-info-retryable',
        name: 'info-retryable',
        caption: 'A message with a button of its own.',
        inputs: { message: 'Indexing is still running.', kind: 'info', retryable: true, actionLabel: 'Refresh' },
        poster: MARKUP,
        source: SOURCES['alert-banner-info-retryable']!,
      },
      {
        id: 'alert-banner-success',
        name: 'success',
        caption: 'The button at the end closes it.',
        inputs: { message: 'The import finished.', kind: 'success', closable: true },
        poster: MARKUP,
        source: SOURCES['alert-banner-success']!,
      },
      {
        id: 'alert-banner-details',
        name: 'details',
        caption: 'More lines under the message, and a link to the fix.',
        component: NasExampleAlertDetails,
        poster: MARKUP,
        source: SOURCES['alert-banner-details']!,
      },
    ],
  },
  {
    id: 'dialog',
    component: NasDialog,
    description: 'A modal dialog: the band, the body, the act and Cancel; while its act runs, nothing closes it.',
    examples: [
      {
        id: 'dialog-rename',
        name: 'rename',
        caption: 'While it saves, Escape, a click outside and the close button do nothing.',
        component: NasExampleDialogRename,
        poster: MARKUP,
        source: SOURCES['dialog-rename']!,
      },
      {
        id: 'dialog-answer',
        name: 'answer',
        caption: 'Escape and a click outside do nothing, and there is no close button. Only Save or Discard closes it.',
        component: NasExampleDialogAnswer,
        poster: MARKUP,
        source: SOURCES['dialog-answer']!,
      },
    ],
  },
  {
    id: 'side-panel',
    component: NasSidePanel,
    description: 'A panel along one side of the screen, modal or beside the page.',
    examples: [
      {
        id: 'side-panel-filters',
        name: 'filters',
        caption: 'One panel at the end, over the page. One at the start, beside the list.',
        component: NasExampleSidePanelFilters,
        poster: MARKUP,
        source: SOURCES['side-panel-filters']!,
      },
      {
        id: 'side-panel-record',
        name: 'record',
        caption:
          'The panel is 40% wide. Two buttons stand before the close button, and a line opens with a back button before its heading.',
        component: NasExampleSidePanelRecord,
        poster: MARKUP,
        source: SOURCES['side-panel-record']!,
      },
      {
        id: 'side-panel-resizable',
        name: 'resizable',
        caption: "Drag the panel's inner edge, or click it for a menu of three widths. The width is remembered.",
        component: NasExampleSidePanelResizable,
        poster: MARKUP,
        source: SOURCES['side-panel-resizable']!,
      },
    ],
  },
  {
    id: 'confirm',
    component: NasExampleConfirmDelete,
    description: 'A confirmation that runs its act: busy while it runs, its failure inside, closed on success.',
    examples: [
      {
        id: 'confirm-delete',
        name: 'delete',
        caption: 'The first try fails inside the confirmation; the second succeeds. The second button asks for a phrase.',
        component: NasExampleConfirmDelete,
        poster: MARKUP,
        source: SOURCES['confirm-delete']!,
      },
    ],
  },
  {
    id: 'toast',
    component: NasExampleToastKinds,
    description: 'Short messages at the foot of the screen; an error stays, and the waiting kind turns into its outcome.',
    examples: [
      {
        id: 'toast-kinds',
        name: 'kinds',
        caption: 'A success with an action, an error that stays, a link, and work still running.',
        component: NasExampleToastKinds,
        poster: MARKUP,
        source: SOURCES['toast-kinds']!,
      },
    ],
  },
  {
    id: 'empty-state',
    component: NasEmptyState,
    description: 'The placeholder for no data: a title, an optional icon and description, and an optional action.',
    examples: [
      {
        id: 'empty-state-title-only',
        name: 'title-only',
        caption: 'Only the heading is required.',
        inputs: { heading: 'No reports yet' },
        poster: MARKUP,
        source: SOURCES['empty-state-title-only']!,
      },
      {
        id: 'empty-state-full',
        name: 'full',
        caption: 'An icon, a line of help and a button.',
        inputs: { icon: '#', heading: 'No sources', description: 'Add a source to start.', actionLabel: 'Add source' },
        poster: MARKUP,
        source: SOURCES['empty-state-full']!,
      },
    ],
  },
  {
    id: 'loading-spinner',
    component: NasLoadingSpinner,
    description: 'A centered spinner while a page waits for its data.',
    examples: [
      {
        id: 'loading-spinner-loading',
        name: 'loading',
        caption: 'A ring that turns while something loads.',
        inputs: { loading: true },
        poster: MARKUP,
        source: SOURCES['loading-spinner-loading']!,
      },
    ],
  },
  {
    id: 'page-header',
    component: NasPageHeader,
    description:
      "A page's title with its trail, its badges, its actions and the line under it; on a phone the outline actions fold behind More.",
    examples: [
      {
        id: 'page-header-title-only',
        name: 'title-only',
        caption: 'Only the heading is required.',
        inputs: { heading: 'Reports' },
        poster: MARKUP,
        source: SOURCES['page-header-title-only']!,
      },
      {
        id: 'page-header-breadcrumbs',
        name: 'breadcrumbs',
        caption: 'The breadcrumbs sit above the heading.',
        inputs: { heading: 'Planner', breadcrumbs: [{ label: 'Teams', route: '/teams' }, { label: 'Planner' }] },
        poster: { kind: 'frame', height: '5rem' },
        source: SOURCES['page-header-breadcrumbs']!,
      },
      {
        id: 'page-header-md',
        name: 'md',
        caption: 'The same header in a smaller size.',
        inputs: { heading: 'Order 11', size: 'md', breadcrumbs: [{ label: 'Orders', route: '/orders' }, { label: 'Order 11' }] },
        poster: { kind: 'frame', height: '4.5rem' },
        source: SOURCES['page-header-md']!,
      },
      {
        id: 'page-header-renamable',
        name: 'renamable',
        caption: 'Click the heading: it becomes a text input.',
        inputs: { heading: 'Quarterly report', size: 'md', renamable: true, renameLabel: 'Report name' },
        poster: MARKUP,
        source: SOURCES['page-header-renamable']!,
      },
      {
        id: 'page-header-actions',
        name: 'actions',
        caption: 'On a phone, More holds the outline actions.',
        component: NasExamplePageHeaderActions,
        poster: MARKUP,
        source: SOURCES['page-header-actions']!,
      },
    ],
  },
  {
    id: 'identity-band',
    component: NasIdentityBand,
    description: 'The strip that leads a pane and says what it is, with places for the name, the figures and the acts.',
    examples: [
      {
        id: 'identity-band-order',
        name: 'order',
        caption: 'The number, the state, the count of lines and the action, in one row.',
        component: NasExampleIdentityBandOrder,
        poster: MARKUP,
        source: SOURCES['identity-band-order']!,
      },
    ],
  },
  {
    id: 'editable-title',
    component: NasEditableTitle,
    description: "A record's name as its own rename control: Enter saves, Escape cancels, leaving saves.",
    examples: [
      {
        id: 'editable-title-rest',
        name: 'rest',
        caption: 'Hover over it: a pencil shows that you can edit it.',
        inputs: { value: 'Quarterly report', size: 'md', label: 'Report name' },
        poster: MARKUP,
        source: SOURCES['editable-title-rest']!,
      },
      {
        id: 'editable-title-plain',
        name: 'plain',
        caption: 'No pencil, and no button.',
        inputs: { value: 'Order #10052', size: 'sm', canEdit: false },
        poster: MARKUP,
        source: SOURCES['editable-title-plain']!,
      },
    ],
  },
  {
    id: 'pagination',
    component: NasPagination,
    description: 'The pager: first, previous, the pages near the current one, next and last.',
    examples: [
      {
        id: 'pagination-first-page',
        name: 'first-page',
        caption: 'First and Previous are disabled: there is no earlier page.',
        inputs: { currentPage: 1, totalPages: 5 },
        poster: MARKUP,
        source: SOURCES['pagination-first-page']!,
      },
      {
        id: 'pagination-middle-page',
        name: 'middle-page',
        caption: 'Each gap of dots hides two pages or more.',
        inputs: { currentPage: 5, totalPages: 10 },
        poster: MARKUP,
        source: SOURCES['pagination-middle-page']!,
      },
    ],
  },
  {
    id: 'detail-list',
    component: NasDetailList,
    description: "One record's labeled values, a line between rows; an absent value is a dash.",
    examples: [
      {
        id: 'detail-list-profile',
        name: 'profile',
        caption: 'Each name sits beside its value.',
        inputs: {
          items: [
            { label: 'Id', value: 'r-7f3a92', mono: true },
            { label: 'Team', value: 'Billing' },
            { label: 'Other teams', value: null },
            { label: 'Attempts', value: 2 },
          ],
        },
        poster: MARKUP,
        source: SOURCES['detail-list-profile']!,
      },
    ],
  },
  {
    id: 'record-view',
    component: NasRecordView,
    description: "A record's View dialog: the band, the page's sections, its act and Close. Closed until opened.",
    examples: [
      {
        id: 'record-view-closed',
        name: 'closed',
        caption: 'Closed until its button opens it. Its details render only while it is open.',
        component: NasExampleRecordViewCustomer,
        poster: MARKUP,
        source: SOURCES['record-view-closed']!,
      },
    ],
  },
  {
    id: 'modal-band',
    component: NasModalBand,
    description: 'The band a dialog opens with: its icon, its title, what it acts on, and the close mark.',
    examples: [
      {
        id: 'modal-band-act',
        name: 'act',
        caption: 'What will happen, and what it will happen to.',
        inputs: { heading: 'Add content', context: 'Payments docs' },
        poster: MARKUP,
        source: SOURCES['modal-band-act']!,
      },
      {
        id: 'modal-band-record',
        name: 'record',
        caption: 'The ID sits beside the name.',
        inputs: { heading: 'Premium v1', context: '#12', contextKind: 'mono' },
        poster: MARKUP,
        source: SOURCES['modal-band-record']!,
      },
    ],
  },
  {
    id: 'multi-select',
    component: NasMultiSelect,
    description: 'Pick several: chips on the trigger, a checkbox per row; a locked choice says why.',
    examples: [
      {
        id: 'multi-select-roles',
        name: 'roles',
        caption: 'The locked role cannot be removed.',
        inputs: {
          label: 'Roles',
          options: [
            { value: 'Admin', label: 'Admin' },
            { value: 'Reader', label: 'Reader', disabled: true, disabledReason: 'from the team' },
          ],
          value: ['Admin', 'Reader'],
        },
        poster: MARKUP,
        source: SOURCES['multi-select-roles']!,
      },
      {
        id: 'multi-select-none',
        name: 'none',
        caption: 'No chips yet.',
        inputs: { label: 'Roles', options: [{ value: 'Admin', label: 'Admin' }], value: [] },
        poster: MARKUP,
        source: SOURCES['multi-select-none']!,
      },
      {
        id: 'multi-select-removable',
        name: 'removable',
        caption: 'Each chip has a remove button, except the locked role.',
        inputs: {
          label: 'Roles',
          options: [
            { value: 'Admin', label: 'Admin' },
            { value: 'Editor', label: 'Editor' },
            { value: 'Reader', label: 'Reader', disabled: true, disabledReason: 'from the team' },
          ],
          value: ['Admin', 'Editor', 'Reader'],
          removable: true,
        },
        poster: MARKUP,
        source: SOURCES['multi-select-removable']!,
      },
      {
        id: 'multi-select-teams',
        name: 'teams',
        caption:
          'With more than ten options there is a search input. The first row selects every team shown. With more than three selected, the trigger shows a count.',
        inputs: {
          label: 'Teams',
          options: [
            'Billing',
            'Design',
            'Finance',
            'Infrastructure',
            'Legal',
            'Marketing',
            'Mobile',
            'Operations',
            'Platform',
            'Research',
            'Sales',
            'Support',
          ].map((team) => ({ value: team.toLowerCase(), label: team })),
          value: ['design', 'mobile', 'research', 'support'],
          selectAll: true,
          summaryAfter: 3,
        },
        poster: MARKUP,
        source: SOURCES['multi-select-teams']!,
      },
      {
        id: 'multi-select-server',
        name: 'server',
        caption: 'People found by searching a server. The ones already selected show their names right away.',
        component: NasExampleMultiSelectServer,
        poster: MARKUP,
        source: SOURCES['multi-select-server']!,
      },
    ],
  },
  {
    id: 'select',
    component: NasSelect,
    description: 'Pick one: a field in a form, a pill in a toolbar; both open one list with headings, notes, badges and reasons.',
    examples: [
      {
        id: 'select-search',
        name: 'search',
        caption: 'With more than ten options, the list opens with a search input at the top.',
        inputs: {
          label: 'Country',
          options: [
            { value: 'at', label: 'Austria' },
            { value: 'be', label: 'Belgium' },
            { value: 'ca', label: 'Canada' },
            { value: 'dk', label: 'Denmark' },
            { value: 'ee', label: 'Estonia' },
            { value: 'fi', label: 'Finland' },
            { value: 'gr', label: 'Greece' },
            { value: 'hu', label: 'Hungary' },
            { value: 'ie', label: 'Ireland' },
            { value: 'jp', label: 'Japan' },
            { value: 'ke', label: 'Kenya' },
            { value: 'lt', label: 'Lithuania' },
          ],
        },
        poster: MARKUP,
        source: SOURCES['select-search']!,
      },
      {
        id: 'select-server',
        name: 'server',
        caption: 'One customer out of many, loaded from a server when the list opens and as you type.',
        component: NasExampleSelectServer,
        poster: MARKUP,
        source: SOURCES['select-server']!,
      },
      {
        id: 'select-stale',
        name: 'stale',
        caption: 'A saved value that is no longer an option shows with a warning, and Fix opens the list.',
        inputs: {
          label: 'Plan',
          value: 'legacy',
          staleLabel: 'Legacy (retired)',
          options: [
            { value: 'basic', label: 'Basic' },
            { value: 'team', label: 'Team' },
          ],
        },
        poster: MARKUP,
        source: SOURCES['select-stale']!,
      },
      {
        id: 'select-clearable',
        name: 'clearable',
        caption: 'The button at the end clears the value.',
        inputs: {
          label: 'Owner',
          value: 'ana',
          clearable: true,
          options: [
            { value: 'ana', label: 'Ana' },
            { value: 'ben', label: 'Ben' },
          ],
        },
        poster: MARKUP,
        source: SOURCES['select-clearable']!,
      },
      {
        id: 'select-field',
        name: 'field',
        caption: 'A select as wide as its form.',
        inputs: {
          label: 'Plan',
          options: [
            { value: '', label: 'Team default', note: 'Standard' },
            { value: 'standard', label: 'Standard', group: 'Monthly', badges: [{ text: 'default', tone: 'primary' }] },
            { value: 'plus', label: 'Plus', group: 'Monthly' },
            { value: 'yearly', label: 'Yearly', group: 'Yearly', disabled: true, disabledReason: 'not offered here' },
          ],
          value: 'standard',
        },
        poster: MARKUP,
        source: SOURCES['select-field']!,
      },
      {
        id: 'select-placeholder',
        name: 'placeholder',
        caption: 'Muted text until there is a value.',
        inputs: {
          label: 'Decision',
          placeholder: 'Choose a decision',
          options: [
            { value: 'allow', label: 'allow' },
            { value: 'ask', label: 'asks first' },
            { value: 'deny', label: 'deny' },
          ],
          value: null,
        },
        poster: MARKUP,
        source: SOURCES['select-placeholder']!,
      },
      {
        id: 'select-pill',
        name: 'pill',
        caption: 'As small as the buttons around it.',
        inputs: {
          label: 'Mode',
          variant: 'pill',
          size: 'xs',
          options: [
            { value: 'ask', label: 'Ask' },
            { value: 'auto', label: 'Automatic' },
          ],
          value: 'auto',
        },
        poster: MARKUP,
        source: SOURCES['select-pill']!,
      },
    ],
  },
  {
    id: 'combobox',
    component: NasCombobox,
    description: 'Free text with suggestions under headings; the text is the value.',
    examples: [
      {
        id: 'combobox-cities',
        name: 'cities',
        caption: 'Pick a suggestion or type a city of your own: the text is the value.',
        inputs: {
          label: 'City',
          placeholder: 'Type a city',
          options: [
            { value: 'Lisbon', label: 'Lisbon', group: 'Portugal' },
            { value: 'Porto', label: 'Porto', group: 'Portugal' },
            { value: 'Dublin', label: 'Dublin', group: 'Ireland' },
            { value: 'Cork', label: 'Cork', group: 'Ireland' },
          ],
          value: '',
        },
        poster: MARKUP,
        source: SOURCES['combobox-cities']!,
      },
      {
        id: 'combobox-patterns',
        name: 'patterns',
        caption: 'A filter that suggests the phrases it understands, each with a note.',
        inputs: {
          label: 'Filter',
          placeholder: 'status:open',
          mono: true,
          options: [
            { value: 'status:open', label: 'status:open', group: 'Status', note: 'every open item' },
            { value: 'status:closed', label: 'status:closed', group: 'Status', note: 'every closed item' },
            { value: 'owner:me', label: 'owner:me', group: 'Owner' },
          ],
          value: '',
        },
        poster: MARKUP,
        source: SOURCES['combobox-patterns']!,
      },
      {
        id: 'combobox-no-match',
        name: 'no-match',
        caption: 'Type a city that is not in the list, such as Paris. When you stop typing, the list says that no city matches.',
        inputs: {
          label: 'City',
          placeholder: 'Type a city',
          noMatchText: 'No city matches',
          options: [
            { value: 'Lisbon', label: 'Lisbon' },
            { value: 'Porto', label: 'Porto' },
            { value: 'Dublin', label: 'Dublin' },
            { value: 'Cork', label: 'Cork' },
          ],
          value: '',
        },
        poster: MARKUP,
        source: SOURCES['combobox-no-match']!,
      },
      {
        id: 'combobox-people',
        name: 'people',
        caption: 'Suggestions loaded from a server as you type. The text you typed is kept when nothing matches.',
        component: NasExampleComboboxPeople,
        poster: MARKUP,
        source: SOURCES['combobox-people']!,
      },
    ],
  },
  {
    id: 'calendar',
    component: NasCalendar,
    description: 'A month of days that stays open on the page, to pick one day or a start and an end.',
    examples: [
      {
        id: 'calendar-day',
        name: 'day',
        caption: 'Click a day to pick it. The buttons show the month before and the month after.',
        component: NasExampleCalendarDay,
        poster: MARKUP,
        source: SOURCES['calendar-day']!,
      },
      {
        id: 'calendar-limits',
        name: 'limits',
        caption: "Days before the 5th, after the 27th and on Sundays can't be picked.",
        component: NasExampleCalendarLimits,
        poster: MARKUP,
        source: SOURCES['calendar-limits']!,
      },
      {
        id: 'calendar-range',
        name: 'range',
        caption: 'Click a start day, then an end day. The days between are tinted.',
        component: NasExampleCalendarRange,
        poster: MARKUP,
        source: SOURCES['calendar-range']!,
      },
      {
        id: 'calendar-picker',
        name: 'picker',
        caption: 'The button shows the picked day. Picking a day closes the calendar.',
        component: NasExampleCalendarPicker,
        poster: MARKUP,
        source: SOURCES['calendar-picker']!,
      },
    ],
  },
  {
    id: 'date-input',
    component: NasExampleDateInputNative,
    description: "The browser's own date input with daisyUI's input class.",
    examples: [
      {
        id: 'date-input-native',
        name: 'native',
        caption: "The browser draws the calendar, in the user's own language.",
        component: NasExampleDateInputNative,
        poster: MARKUP,
        source: SOURCES['date-input-native']!,
      },
      {
        id: 'date-input-datetime',
        name: 'datetime',
        caption: 'One input takes the date and the time. The value has no time zone.',
        component: NasExampleDateInputDatetime,
        poster: MARKUP,
        source: SOURCES['date-input-datetime']!,
      },
    ],
  },
  {
    id: 'date-range',
    component: NasDateRange,
    description: "A range of dates on two of the browser's own date boxes, From and To, with presets as buttons.",
    examples: [
      {
        id: 'date-range-report',
        name: 'report',
        caption: "A report's range: either end may stay open; three presets set a whole range.",
        component: NasExampleDateRangeReport,
        poster: MARKUP,
        source: SOURCES['date-range-report']!,
      },
      {
        id: 'date-range-times',
        name: 'times',
        caption: 'A date and a time at each end.',
        inputs: { time: true, value: { from: '2026-04-02T09:00', to: '2026-04-02T17:30' } },
        poster: MARKUP,
        source: SOURCES['date-range-times']!,
      },
    ],
  },
  {
    id: 'money-box',
    component: NasMoneyBox,
    description: "An amount of money: the host's format once the box is left, digits held to their limits, a number its value.",
    examples: [
      {
        id: 'money-box-price',
        name: 'price',
        caption: 'Two decimals, grouped the way the language of the page writes numbers.',
        inputs: { label: 'Price', value: 1234.5, min: 0 },
        poster: MARKUP,
        source: SOURCES['money-box-price']!,
      },
    ],
  },
  {
    id: 'number-box',
    component: NasNumberBox,
    description: 'A number typed as digits: held to its places as it is typed, stepped by the arrow keys or by two buttons.',
    examples: [
      {
        id: 'number-box-whole',
        name: 'whole',
        caption: 'Only digits can be typed. The arrow keys change the number by one.',
        inputs: { label: 'Seats', value: 24, min: 0 },
        poster: MARKUP,
        source: SOURCES['number-box-whole']!,
      },
      {
        id: 'number-box-decimals',
        name: 'decimals',
        caption: 'One decimal place, in steps of 0.5. Leave the input to see the unit.',
        component: NasExampleNumberBoxDecimals,
        poster: MARKUP,
        source: SOURCES['number-box-decimals']!,
      },
      {
        id: 'number-box-stepper',
        name: 'stepper',
        caption: 'The buttons change the number by one, between 1 and 12.',
        component: NasExampleNumberBoxStepper,
        poster: MARKUP,
        source: SOURCES['number-box-stepper']!,
      },
      {
        id: 'number-box-refused',
        name: 'refused',
        caption: 'Type a letter, a minus sign or a fourth digit. The hint says why the input did not take it.',
        component: NasExampleNumberBoxRefused,
        poster: MARKUP,
        source: SOURCES['number-box-refused']!,
      },
    ],
  },
  {
    id: 'bullet-list',
    component: NasBulletList,
    description: 'A list of short texts edited one box per item: Enter adds, Backspace removes, a drag or Alt with an arrow moves.',
    examples: [
      {
        id: 'bullet-list-steps',
        name: 'steps',
        caption: 'Steps to reproduce, as typed.',
        inputs: { label: 'Steps to reproduce', value: ['Open the report', 'Press Export', 'Wait for the file'] },
        poster: { kind: 'frame', height: '11.5rem' },
        source: SOURCES['bullet-list-steps']!,
      },
      {
        id: 'bullet-list-bullets',
        name: 'bullets',
        caption: 'A bullet before each item.',
        inputs: { label: 'Release notes', bullets: true, value: ['Faster export', 'A clearer error'] },
        poster: { kind: 'frame', height: '8.5rem' },
        source: SOURCES['bullet-list-bullets']!,
      },
      {
        id: 'bullet-list-plain',
        name: 'plain',
        caption: 'No handles and no bullets. Alt with the arrow keys still moves an item.',
        inputs: { label: 'Ingredients', handles: false, value: ['Two eggs', 'A cup of flour'] },
        poster: { kind: 'frame', height: '8.5rem' },
        source: SOURCES['bullet-list-plain']!,
      },
      {
        id: 'bullet-list-notes',
        name: 'notes',
        caption: 'The number moves to the item you are in. Under the list, the HTML it would save.',
        component: NasExampleBulletListNotes,
        poster: { kind: 'frame', height: '17.5rem' },
        source: SOURCES['bullet-list-notes']!,
      },
    ],
  },
  {
    id: 'tree',
    component: NasTree,
    description:
      'A tree of nodes that open and close, with checkboxes, a search, a menu of actions on a node and a window of rows for hundreds of nodes.',
    examples: [
      {
        id: 'tree-permissions',
        name: 'permissions',
        caption: 'A fully checked branch is its own key. A branch with some children checked shows as partly checked.',
        component: NasExampleTreePermissions,
        poster: { kind: 'frame', height: '18.5rem' },
        source: SOURCES['tree-permissions']!,
      },
      {
        id: 'tree-folders',
        name: 'folders',
        caption: 'A thousand files: a search input above, and only the rows near the screen are rendered.',
        component: NasExampleTreeFolders,
        poster: { kind: 'frame', height: '23.5rem' },
        source: SOURCES['tree-folders']!,
      },
      {
        id: 'tree-actions',
        name: 'actions',
        caption: 'Click the button at the end of a row to see its actions. A locked file cannot be deleted.',
        component: NasExampleTreeActions,
        poster: { kind: 'frame', height: '10rem' },
        source: SOURCES['tree-actions']!,
      },
    ],
  },
  {
    id: 'reorder-list',
    component: NasReorderList,
    description: 'A list a person puts in order by a drag or by the keys, its new place said aloud; the same for a row of tabs.',
    examples: [
      {
        id: 'reorder-list-columns',
        name: 'columns',
        caption: "A table's columns, in the order they show.",
        inputs: { label: 'Columns', items: ['Name', 'Team', 'Start date', 'Notes'], testId: 'columns' },
        poster: { kind: 'frame', height: '15rem' },
        source: SOURCES['reorder-list-columns']!,
      },
      {
        id: 'reorder-list-tabs',
        name: 'tabs',
        caption: 'Reorder the tabs by dragging them along the row, or with Alt, Shift and an arrow key.',
        component: NasExampleReorderListTabs,
        poster: MARKUP,
        source: SOURCES['reorder-list-tabs']!,
      },
    ],
  },
  {
    id: 'menu',
    component: NasMenu,
    description: 'Items behind one button: a pill that names the menu, or three dots at the end of a row.',
    examples: [
      {
        id: 'menu-submenus',
        name: 'submenus',
        caption: 'An icon per item, and items that open a submenu.',
        inputs: {
          label: 'Actions',
          items: [
            { id: 'edit', label: 'Edit', icon: 'pencil' },
            { id: 'copy', label: 'Copy', icon: 'copy' },
            {
              id: 'move',
              label: 'Move to',
              items: [
                { id: 'inbox', label: 'Inbox' },
                {
                  id: 'later',
                  label: 'Later',
                  items: [
                    { id: 'tomorrow', label: 'Tomorrow' },
                    { id: 'next-week', label: 'Next week' },
                  ],
                },
              ],
            },
          ],
        },
        poster: MARKUP,
        source: SOURCES['menu-submenus']!,
      },
      {
        id: 'menu-choices',
        name: 'choices',
        caption: 'A checkbox, two radio buttons under their heading, and a link to a page.',
        component: NasExampleMenuChoices,
        poster: MARKUP,
        source: SOURCES['menu-choices']!,
      },
      {
        id: 'menu-context',
        name: 'context',
        caption: 'The same items, opened at the pointer by the context menu.',
        component: NasExampleMenuContext,
        poster: MARKUP,
        source: SOURCES['menu-context']!,
      },
      {
        id: 'menu-pill',
        name: 'pill',
        caption: 'The button shows the name of the menu.',
        inputs: {
          label: 'Insert template',
          items: [
            { id: 'bug', label: 'Bug report' },
            { id: 'brief', label: 'Brief', note: 'five sections' },
          ],
        },
        poster: MARKUP,
        source: SOURCES['menu-pill']!,
      },
      {
        id: 'menu-icon',
        name: 'icon',
        caption: 'Three dots at the end of a row. A danger item is in the error color.',
        inputs: {
          label: 'Row actions',
          variant: 'icon',
          size: 'xs',
          align: 'end',
          items: [
            { id: 'rename', label: 'Rename' },
            { id: 'delete', label: 'Delete', danger: true },
          ],
        },
        poster: MARKUP,
        source: SOURCES['menu-icon']!,
      },
    ],
  },
  {
    id: 'copy-button',
    component: NasCopyButton,
    description: 'Copy one piece of text: the copy glyph and its words, then the check and Copied for a moment.',
    examples: [
      {
        id: 'copy-button-row',
        name: 'row',
        caption: 'A small button for a row. Click it: the icon becomes a check.',
        inputs: { text: 'release/2.4', label: '', name: 'branch' },
        poster: MARKUP,
        source: SOURCES['copy-button-row']!,
      },
      {
        id: 'copy-button-copy-all',
        name: 'copy-all',
        caption: 'The same button with text beside the icon.',
        inputs: { text: 'branch: release/2.4', label: 'Copy all' },
        poster: MARKUP,
        source: SOURCES['copy-button-copy-all']!,
      },
    ],
  },
  {
    id: 'tooltip-button',
    component: NasTooltipButton,
    description: 'A fact found nowhere else on the page, one press away.',
    examples: [
      {
        id: 'tooltip-button-rest',
        name: 'rest',
        caption: 'Click it to read the tooltip.',
        inputs: { label: 'About the monthly limit', text: 'The limit resets on the first of each month.' },
        poster: MARKUP,
        source: SOURCES['tooltip-button-rest']!,
      },
    ],
  },
  {
    id: 'value',
    component: NasValue,
    description: "One typed value of a record, in its kind's one treatment; an absent value is a muted dash.",
    examples: [
      {
        id: 'value-count',
        name: 'count',
        caption: 'The unit follows the number.',
        inputs: { kind: 'count', value: 172, unit: 'turns' },
        poster: MARKUP,
        source: SOURCES['value-count']!,
      },
      {
        id: 'value-percent',
        name: 'percent',
        caption: 'One decimal at most.',
        inputs: { kind: 'percent', value: 0.873 },
        poster: MARKUP,
        source: SOURCES['value-percent']!,
      },
      {
        id: 'value-duration',
        name: 'duration',
        caption: 'Milliseconds, shown as the two largest units.',
        inputs: { kind: 'duration', value: 59520000 },
        poster: MARKUP,
        source: SOURCES['value-duration']!,
      },
      {
        id: 'value-bytes',
        name: 'bytes',
        caption: 'A readable size, from a number of bytes.',
        inputs: { kind: 'bytes', value: 1610612736 },
        poster: MARKUP,
        source: SOURCES['value-bytes']!,
      },
      {
        id: 'value-ms',
        name: 'ms',
        caption: 'A short time, with its unit.',
        inputs: { kind: 'ms', value: 42 },
        poster: MARKUP,
        source: SOURCES['value-ms']!,
      },
      {
        id: 'value-id',
        name: 'id',
        caption: 'The # is added for you.',
        inputs: { kind: 'id', value: 10000007 },
        poster: MARKUP,
        source: SOURCES['value-id']!,
      },
      {
        id: 'value-absent',
        name: 'absent',
        caption: 'A dash for a missing value.',
        inputs: { kind: 'count', value: null },
        poster: MARKUP,
        source: SOURCES['value-absent']!,
      },
    ],
  },
  {
    id: 'tabs',
    component: NasTabs,
    description: "In-page tabs: a page's sections or a row's details, a count beside a label, a row that scrolls when it holds more.",
    examples: [
      {
        id: 'tabs-border',
        name: 'border',
        caption: 'A line under the open tab, and no box around the row.',
        inputs: {
          tabs: [
            { id: 'details', label: 'Details' },
            { id: 'history', label: 'History', count: 8 },
          ],
          active: 'details',
        },
        poster: MARKUP,
        source: SOURCES['tabs-border']!,
      },
      {
        id: 'tabs-lift',
        name: 'lift',
        caption: 'The open tab and the card under it are one shape.',
        inputs: {
          variant: 'lift',
          tabs: [
            { id: 'overview', label: 'Overview' },
            { id: 'items', label: 'Items', count: 22 },
            { id: 'errors', label: 'Errors', count: 1, tone: 'error' },
          ],
          active: 'items',
        },
        poster: MARKUP,
        source: SOURCES['tabs-lift']!,
      },
      {
        id: 'tabs-documents',
        name: 'documents',
        caption:
          'More tabs than fit in the row: it scrolls, with a button at each end. Each tab has a close button, and the Delete key closes a tab.',
        component: NasExampleTabsDocuments,
        poster: { kind: 'frame', height: '3.5rem' },
        source: SOURCES['tabs-documents']!,
      },
      {
        id: 'tabs-wrap',
        name: 'wrap',
        caption: 'The same tabs with wrap: they wrap onto a second line, so every tab is visible and there are no scroll buttons.',
        component: NasExampleTabsWrap,
        poster: { kind: 'frame', height: '5.5rem' },
        source: SOURCES['tabs-wrap']!,
      },
    ],
  },
  {
    id: 'steps',
    component: NasSteps,
    description: 'Where a person is in a sequence: done, current, not yet, blocked or failed, each with its reason; never pressable.',
    examples: [
      {
        id: 'steps-approval',
        name: 'approval',
        caption: "A request's approval: a blocked step and a failed one say why.",
        inputs: {
          label: 'Approval',
          orientation: 'responsive',
          steps: [
            { id: 'draft', label: 'Draft', state: 'done' },
            { id: 'manager', label: 'Manager approves', state: 'done' },
            { id: 'finance', label: 'Finance approves the budget for the quarter', state: 'blocked', reason: 'Waiting on the budget' },
            { id: 'legal', label: 'Legal review', state: 'failed', reason: 'No contract attached' },
            { id: 'done', label: 'Sent', state: 'upcoming' },
          ],
        },
        poster: MARKUP,
        source: SOURCES['steps-approval']!,
      },
      {
        id: 'steps-wizard',
        name: 'wizard',
        caption: "A wizard's progress, down the page.",
        inputs: {
          label: 'New project',
          orientation: 'vertical',
          steps: [
            { id: 'name', label: 'Name', state: 'done' },
            { id: 'people', label: 'People', state: 'current' },
            { id: 'review', label: 'Review', state: 'upcoming' },
          ],
        },
        poster: MARKUP,
        source: SOURCES['steps-wizard']!,
      },
    ],
  },
  {
    id: 'avatar',
    component: NasAvatar,
    description: "A person's picture, or their initials when there is none.",
    examples: [
      {
        id: 'avatar-initials',
        name: 'initials',
        caption: 'Initials from the first and last words of the name.',
        inputs: { name: 'Grace Lindqvist' },
        poster: MARKUP,
        source: SOURCES['avatar-initials']!,
      },
      {
        id: 'avatar-sizes',
        name: 'sizes',
        caption: 'Three sizes; a picture that does not load shows the initials.',
        component: NasExampleAvatarSizes,
        poster: MARKUP,
        source: SOURCES['avatar-sizes']!,
      },
    ],
  },
  {
    id: 'progress',
    component: NasProgress,
    description: 'How far along something is: a named bar, or one that moves until there is a value.',
    examples: [
      {
        id: 'progress-upload',
        name: 'upload',
        caption: 'The bar fills to its value.',
        inputs: { label: 'Uploading the import', value: 42 },
        poster: MARKUP,
        source: SOURCES['progress-upload']!,
      },
      {
        id: 'progress-waiting',
        name: 'waiting',
        caption: 'No value yet: the bar moves.',
        inputs: { label: 'Preparing the export' },
        poster: MARKUP,
        source: SOURCES['progress-waiting']!,
      },
    ],
  },
  {
    id: 'grow',
    component: NasGrow,
    description: 'A text area that grows with what is typed, up to a number of rows, then scrolls.',
    examples: [
      {
        id: 'grow-notes',
        name: 'notes',
        caption: 'Up to five lines, then a scroll.',
        component: NasExampleGrowNotes,
        poster: { kind: 'frame', height: '8.5rem' },
        source: SOURCES['grow-notes']!,
      },
      {
        id: 'grow-answer',
        name: 'answer',
        caption: 'It opens at six lines and grows to twelve.',
        component: NasExampleGrowAnswer,
        poster: { kind: 'frame', height: '13rem' },
        source: SOURCES['grow-answer']!,
      },
    ],
  },
  {
    id: 'splitter',
    component: NasSplitter,
    description: 'Two panes and a separator a person drags or moves with the keys; each pane keeps its least size.',
    examples: [
      {
        id: 'splitter-panes',
        name: 'panes',
        caption: 'A list and its details. The split is saved in the browser.',
        component: NasExampleSplitterPanes,
        poster: { kind: 'frame', height: '16rem' },
        source: SOURCES['splitter-panes']!,
      },
      {
        id: 'splitter-presets',
        name: 'presets',
        caption: 'Click the divider, without dragging: its menu has three sizes by name, and one step each way.',
        component: NasExampleSplitterPresets,
        poster: { kind: 'frame', height: '16rem' },
        source: SOURCES['splitter-presets']!,
      },
    ],
  },
  {
    id: 'file-drop',
    component: NasFileDrop,
    description: 'An area to drop files on, with a button in it; each file checked before it is sent, an error per file.',
    examples: [
      {
        id: 'file-drop-import',
        name: 'import',
        caption: 'One spreadsheet, up to 50 MB.',
        inputs: { accept: '.csv,.xlsx', maxSize: 52428800, hint: 'CSV or Excel, up to 50 MB', testId: 'import' },
        poster: MARKUP,
        source: SOURCES['file-drop-import']!,
      },
      {
        id: 'file-drop-attachments',
        name: 'attachments',
        caption: 'Up to five at once. A progress bar shows how far each upload is.',
        component: NasExampleFileDropAttachments,
        poster: MARKUP,
        source: SOURCES['file-drop-attachments']!,
      },
    ],
  },
  {
    id: 'tooltip',
    component: NasTooltip,
    description: 'The words behind a badge, a glyph or a cut name, on every pointer.',
    examples: [
      {
        id: 'tooltip-badge',
        name: 'badge',
        caption: 'Hover the badge, or tap it on a touch screen.',
        component: NasExampleTooltipBadge,
        poster: MARKUP,
        source: SOURCES['tooltip-badge']!,
      },
    ],
  },
  {
    id: 'popover',
    component: NasPopover,
    description: 'Rich content behind a trigger that keeps its own look.',
    examples: [
      {
        id: 'popover-card',
        name: 'card',
        caption: 'A button that opens a card.',
        component: NasExamplePopoverCard,
        poster: MARKUP,
        source: SOURCES['popover-card']!,
      },
    ],
  },
  {
    id: 'config-field',
    component: NasConfigField,
    description: 'One field of a configuration, drawn from its model.',
    examples: [
      {
        id: 'config-field-kinds',
        name: 'kinds',
        caption: 'One field of each kind.',
        component: NasExampleConfigFields,
        poster: MARKUP,
        source: SOURCES['config-field-kinds']!,
      },
    ],
  },
  {
    id: 'auto-close',
    component: NasAutoClose,
    description: 'A menu made of a details element that closes as a menu does.',
    examples: [
      {
        id: 'auto-close-menu',
        name: 'menu',
        caption: 'A menu that closes on a click outside and on Escape.',
        component: NasExampleDetailsMenu,
        poster: MARKUP,
        source: SOURCES['auto-close-menu']!,
      },
    ],
  },
  {
    id: 'follow-bottom',
    component: NasFollowBottom,
    description: 'A list that follows its newest line while the reader is at the bottom.',
    examples: [
      {
        id: 'follow-bottom-log',
        name: 'log',
        caption: 'The newest line stays in sight as the log grows.',
        component: NasExampleFollowLog,
        poster: { kind: 'frame', height: '8rem' },
        source: SOURCES['follow-bottom-log']!,
      },
    ],
  },
  {
    id: 'click-outside',
    component: NasClickOutside,
    description: 'A press outside an element, for a panel that closes on one.',
    examples: [
      {
        id: 'click-outside-panel',
        name: 'panel',
        caption: 'A click anywhere outside the panel closes it.',
        component: NasExampleClickOutsidePanel,
        poster: MARKUP,
        source: SOURCES['click-outside-panel']!,
      },
    ],
  },
  {
    id: 'glyph',
    component: NasGlyph,
    description: 'The small drawings the parts use, each by name and each replaceable.',
    examples: [
      {
        id: 'glyph-names',
        name: 'names',
        caption: 'Every icon, by name.',
        component: NasExampleGlyphNames,
        poster: MARKUP,
        source: SOURCES['glyph-names']!,
      },
    ],
  },
  {
    id: 'theme-region',
    component: NasThemeRegion,
    description: 'One region on a theme and a scheme of its own while the page stays on another.',
    examples: [
      {
        id: 'theme-region-dark',
        name: 'dark',
        caption: "The same card on the page's theme and on the example theme's Dark.",
        component: NasExampleThemeRegionDark,
        poster: MARKUP,
        source: SOURCES['theme-region-dark']!,
      },
    ],
  },
  {
    id: 'theme-menu',
    component: NasThemeMenu,
    description: 'The theme picker: the scheme row, the registered themes with their dots and the plain daisyUI themes.',
    examples: [
      {
        id: 'theme-menu-rows',
        name: 'rows',
        caption: "The themes come from the app's configuration.",
        component: NasExampleThemeMenuRows,
        poster: { kind: 'frame', height: '2.5rem' },
        source: SOURCES['theme-menu-rows']!,
      },
    ],
  },
  {
    id: 'shell',
    component: NasShell,
    description: "An application's frame: the sidebar, the top bar, the page's one scroll area and the footer.",
    examples: [
      {
        id: 'shell-frame',
        name: 'frame',
        caption: 'The sidebar, the bar at the top and the page between them.',
        component: NasExampleShellFrame,
        poster: { kind: 'frame', height: '24rem' },
        source: SOURCES['shell-frame']!,
      },
    ],
  },
  {
    id: 'sidebar',
    component: NasSidebar,
    description: "The sidebar: the application's name, its menu, and a rail it folds to.",
    examples: [
      {
        id: 'sidebar-frame',
        name: 'frame',
        caption: 'The button at the top collapses it to a narrow rail.',
        component: NasExampleSidebarFrame,
        poster: { kind: 'frame', height: '24rem' },
        source: SOURCES['sidebar-frame']!,
      },
    ],
  },
  {
    id: 'navbar',
    component: NasNavbar,
    description: 'The top bar, with a slot at its center and one at its end.',
    examples: [
      {
        id: 'navbar-seams',
        name: 'seams',
        caption: 'A view switch in its center, an action at its end.',
        component: NasExampleNavbarSeams,
        poster: { kind: 'frame', height: '5rem' },
        source: SOURCES['navbar-seams']!,
      },
    ],
  },
  {
    id: 'nav-tree',
    component: NasNavTree,
    description: 'The menu as a tree of groups, sections and pages, drawn for the sidebar or for the mobile menu.',
    examples: [
      {
        id: 'nav-tree-forms',
        name: 'forms',
        caption: 'One menu shown both ways, with a tag beside a label.',
        component: NasExampleNavTreeForms,
        poster: { kind: 'frame', height: '19rem' },
        source: SOURCES['nav-tree-forms']!,
      },
      {
        id: 'nav-tree-groups',
        name: 'groups',
        caption: 'Groups with an icon and a color; all but the first open and close.',
        component: NasExampleNavTreeGroups,
        poster: { kind: 'frame', height: '16rem' },
        source: SOURCES['nav-tree-groups']!,
      },
    ],
  },
  {
    id: 'mobile-menu',
    component: NasMobileMenu,
    description: "The phone's menu: a sheet over the page with the menu and the footer.",
    examples: [
      {
        id: 'mobile-menu-sheet',
        name: 'sheet',
        caption: 'A button opens the sheet; Escape or a link closes it.',
        component: NasExampleMobileMenuSheet,
        poster: { kind: 'frame', height: '3rem' },
        source: SOURCES['mobile-menu-sheet']!,
      },
    ],
  },
  {
    id: 'footer',
    component: NasFooter,
    description: "The footer: the application's links, and a host's own end.",
    examples: [
      {
        id: 'footer-links',
        name: 'links',
        caption: 'Two links, side by side.',
        component: NasExampleFooterLinks,
        poster: MARKUP,
        source: SOURCES['footer-links']!,
      },
    ],
  },
  {
    id: 'field',
    component: NasField,
    description: "The frame around one control: its label, required mark, hint, error and reasons, from the control's own state.",
    examples: [
      {
        id: 'field-states',
        name: 'states',
        caption: 'Each state is one click away. Submit shows the error on a required field that is empty.',
        component: NasExampleFieldStates,
        poster: MARKUP,
        source: SOURCES['field-states']!,
      },
      {
        id: 'field-order',
        name: 'order',
        caption: 'Click Order: focus moves to the first invalid field.',
        component: NasExampleFieldOrder,
        poster: MARKUP,
        source: SOURCES['field-order']!,
      },
      {
        id: 'field-beside',
        name: 'beside',
        caption: 'The label stands beside each one-line field, and above the summary. On a phone, every label is above.',
        component: NasExampleFieldBeside,
        poster: MARKUP,
        source: SOURCES['field-beside']!,
      },
    ],
  },
  {
    id: 'list-frame',
    component: NasListFrame,
    description:
      "A list page's frame: the header and its acts, a toolbar, a selection bar, a body that fills the rest and a footer under it.",
    examples: [
      {
        id: 'list-frame-invoices',
        name: 'invoices',
        caption: 'The buttons above the list switch its state.',
        component: NasExampleListFrameInvoices,
        poster: { kind: 'frame', height: '24rem' },
        source: SOURCES['list-frame-invoices']!,
      },
      {
        id: 'list-frame-paged',
        name: 'paged',
        caption: 'The count and the page buttons stay in view under the list as it scrolls.',
        component: NasExampleListFramePaged,
        poster: { kind: 'frame', height: '24rem' },
        source: SOURCES['list-frame-paged']!,
      },
      {
        id: 'list-frame-back',
        name: 'back',
        caption: 'The back button is a link to the page the breadcrumb names.',
        component: NasExampleListFrameBack,
        poster: { kind: 'frame', height: '18rem' },
        source: SOURCES['list-frame-back']!,
      },
    ],
  },
  {
    id: 'settings-frame',
    component: NasSettingsFrame,
    description: "A settings page's frame: Back, the title, Save and the fields.",
    examples: [
      {
        id: 'settings-frame-profile',
        name: 'profile',
        caption: 'Back and Save are in the header, above the form.',
        component: NasExampleSettingsFrameProfile,
        poster: { kind: 'frame', height: '18rem' },
        source: SOURCES['settings-frame-profile']!,
      },
    ],
  },
  {
    id: 'message-frame',
    component: NasMessageFrame,
    description: 'A page that says one thing: a glyph, one sentence and one action.',
    examples: [
      {
        id: 'message-frame-gone',
        name: 'gone',
        caption: 'An icon and one sentence, alone on the page.',
        inputs: { text: 'This record was deleted.', glyph: 'warning' },
        poster: MARKUP,
        source: SOURCES['message-frame-gone']!,
      },
    ],
  },
  {
    id: 'report-frame',
    component: NasReportFrame,
    description: "A report's frame: Back, the title and Export, its filters, the table and a side column.",
    examples: [
      {
        id: 'report-frame-sales',
        name: 'sales',
        caption: 'Back, the title and Export; its filters; the table; totals beside it.',
        component: NasExampleReportFrameSales,
        poster: { kind: 'frame', height: '24.5rem' },
        source: SOURCES['report-frame-sales']!,
      },
    ],
  },
  {
    id: 'editor-frame',
    component: NasEditorFrame,
    description:
      "A record editor's frame: the save state, the sections to jump to with the one in view marked, the acts and a side column.",
    examples: [
      {
        id: 'editor-frame-invoice',
        name: 'invoice',
        caption:
          'Its save state under the title, its sections to jump to, and a leave guard while a change is unsaved. The link of the section in view is marked.',
        component: NasExampleEditorFrameInvoice,
        poster: MARKUP,
        source: SOURCES['editor-frame-invoice']!,
      },
    ],
  },
  {
    id: 'dashboard-frame',
    component: NasDashboardFrame,
    description: "A dashboard's frame: the title, the filters and cards that wrap.",
    examples: [
      {
        id: 'dashboard-frame-today',
        name: 'today',
        caption: 'Cards that wrap to as many columns as fit.',
        component: NasExampleDashboardFrameToday,
        poster: { kind: 'frame', height: '22rem' },
        source: SOURCES['dashboard-frame-today']!,
      },
    ],
  },
  {
    id: 'wizard-frame',
    component: NasWizardFrame,
    description: "A wizard's frame: the steps, the current step's body, Back and Next.",
    examples: [
      {
        id: 'wizard-frame-project',
        name: 'project',
        caption: 'Next waits for a name; the last step finishes; leaving halfway asks first.',
        component: NasExampleWizardFrameProject,
        poster: MARKUP,
        source: SOURCES['wizard-frame-project']!,
      },
    ],
  },
  {
    id: 'page-state',
    component: NasPageState,
    description: "A data page's states: its data, the first load, the failure with Retry, an empty answer and a refusal.",
    examples: [
      {
        id: 'page-state-empty',
        name: 'empty',
        caption: 'The request succeeded and returned no rows.',
        inputs: { emptyText: 'No invoices yet' },
        poster: MARKUP,
        source: SOURCES['page-state-empty']!,
      },
      {
        id: 'page-state-error',
        name: 'error',
        caption: 'Retry loads the data again.',
        inputs: { error: 'The invoices could not be read.' },
        poster: MARKUP,
        source: SOURCES['page-state-error']!,
      },
    ],
  },
  {
    id: 'table',
    component: NasTable,
    description: "A table over a source: the page's own rows and cells, its state rows in a body of their own.",
    examples: [
      {
        id: 'table-plain',
        name: 'plain',
        caption: 'A header, five rows and nothing else.',
        component: NasExampleTablePlain,
        poster: MARKUP,
        source: SOURCES['table-plain']!,
      },
      {
        id: 'table-local',
        name: 'local',
        caption: 'Ten rows from an array: sorted by name, four to a page. Click a header to sort them again.',
        component: NasExampleTableLocal,
        poster: MARKUP,
        source: SOURCES['table-local']!,
      },
      {
        id: 'table-blocks',
        name: 'blocks',
        caption: 'Drag the scrollbar anywhere in 100,000 rows: the rows there load, and the count of requests stays small.',
        component: NasExampleTableBlocks,
        poster: { kind: 'frame', height: '23rem' },
        source: SOURCES['table-blocks']!,
      },
      {
        id: 'table-view-saved',
        name: 'view-saved',
        caption: 'Sort the list, resize a column, hide one. The value under the table is the whole view, and a reload brings it back.',
        component: NasExampleTableViewSaved,
        poster: { kind: 'frame', height: '30rem' },
        source: SOURCES['table-view-saved']!,
      },
    ],
  },
  {
    id: 'column-sort',
    component: NasColumnSort,
    description: 'A header cell that sorts its table: ascending, descending, off; Shift adds a column.',
    examples: [
      {
        id: 'column-sort-names',
        name: 'names',
        caption: 'Two sortable columns, one of text and one of numbers.',
        component: NasExampleColumnSortNames,
        poster: MARKUP,
        source: SOURCES['column-sort-names']!,
      },
    ],
  },
  {
    id: 'table-row',
    component: NasTableRow,
    description: 'A row that opens: a press on it presses its one link, which is its tab stop.',
    examples: [
      {
        id: 'table-row-open',
        name: 'open',
        caption: 'The star has its own click, and so does the row.',
        component: NasExampleTableRowOpen,
        poster: MARKUP,
        source: SOURCES['table-row-open']!,
      },
      {
        id: 'table-row-plain',
        name: 'plain',
        caption: 'Rows from an array on the page, in a table with no source. Clicking a row opens it.',
        component: NasExampleTableRowPlain,
        poster: MARKUP,
        source: SOURCES['table-row-plain']!,
      },
    ],
  },
  {
    id: 'table-state',
    component: NasTableState,
    description: 'The state rows of a table: placeholders while it loads, empty, failed with Retry, refused.',
    examples: [
      {
        id: 'table-state-kinds',
        name: 'kinds',
        caption: 'Choose the next response, then watch the same rows show each state.',
        component: NasExampleTableStateKinds,
        poster: MARKUP,
        source: SOURCES['table-state-kinds']!,
      },
    ],
  },
  {
    id: 'table-scroll',
    component: NasTableScroll,
    description: 'The scroll area around a table and the header that stays at its top.',
    examples: [
      {
        id: 'table-scroll-sticky',
        name: 'sticky',
        caption: 'A scroll area sized by the page, with a header that stays in place while the rows scroll.',
        component: NasExampleTableScrollSticky,
        poster: MARKUP,
        source: SOURCES['table-scroll-sticky']!,
      },
    ],
  },
  {
    id: 'infinite-scroll',
    component: NasInfiniteScroll,
    description: 'The next page asked for as the end of the rows comes near, once per page.',
    examples: [
      {
        id: 'infinite-scroll-append',
        name: 'append',
        caption: 'Sixty entries, fifteen at a time.',
        component: NasExampleInfiniteScrollAppend,
        poster: { kind: 'frame', height: '18rem' },
        source: SOURCES['infinite-scroll-append']!,
      },
    ],
  },
  {
    id: 'virtual-rows',
    component: NasVirtualRows,
    description: "Only the rows near the screen drawn, the table's semantics kept.",
    examples: [
      {
        id: 'virtual-rows-thousands',
        name: 'thousands',
        caption: '5,000 rows loaded, a few dozen rendered.',
        component: NasExampleVirtualRowsThousands,
        poster: { kind: 'frame', height: '20rem' },
        source: SOURCES['virtual-rows-thousands']!,
      },
      {
        id: 'virtual-rows-groups',
        name: 'groups',
        caption: '10,000 rows in groups. Close a group: the rows after it move up.',
        component: NasExampleVirtualRowsGroups,
        poster: { kind: 'frame', height: '20rem' },
        source: SOURCES['virtual-rows-groups']!,
      },
    ],
  },
  {
    id: 'virtual-columns',
    component: NasVirtualColumns,
    description: 'Only the columns near the screen drawn, in the header and in every row.',
    examples: [
      {
        id: 'virtual-columns-wide',
        name: 'wide',
        caption: 'Scroll sideways: 200 columns, a dozen rendered, and the first one pinned.',
        component: NasExampleVirtualColumnsWide,
        poster: { kind: 'frame', height: '20rem' },
        source: SOURCES['virtual-columns-wide']!,
      },
    ],
  },
  {
    id: 'row-select',
    component: NasRowSelect,
    description: "A row's checkbox and the header's, picking rows by key across pages.",
    examples: [
      {
        id: 'row-select-picks',
        name: 'picks',
        caption: "Select a few rows, every row shown, or every row there is. One row can't be selected.",
        component: NasExampleRowSelectPicks,
        poster: MARKUP,
        source: SOURCES['row-select-picks']!,
      },
    ],
  },
  {
    id: 'column-pin',
    component: NasColumnPin,
    description: 'The first columns of a wide table held at its start edge, and the last at its end edge.',
    examples: [
      {
        id: 'column-pin-wide',
        name: 'wide',
        caption: 'Twelve months scroll sideways while the site and region columns stay pinned.',
        component: NasExampleColumnPinWide,
        poster: { kind: 'frame', height: '15rem' },
        source: SOURCES['column-pin-wide']!,
      },
      {
        id: 'column-pin-ends',
        name: 'ends',
        caption: 'Scroll sideways: the site stays at the start edge and the total at the end edge.',
        component: NasExampleColumnPinEnds,
        poster: { kind: 'frame', height: '15rem' },
        source: SOURCES['column-pin-ends']!,
      },
    ],
  },
  {
    id: 'column-resize',
    component: NasColumnResize,
    description: 'A column a person widens or narrows, by pointer and by keyboard.',
    examples: [
      {
        id: 'column-resize-widths',
        name: 'widths',
        caption: "Drag the Title column's edge, or focus it and use the arrow keys.",
        component: NasExampleColumnResizeWidths,
        poster: MARKUP,
        source: SOURCES['column-resize-widths']!,
      },
      {
        id: 'column-resize-fit',
        name: 'fit',
        caption:
          'The Place column took the width of its longest place. Double-click the edge of Guide, or click it and pick Fit to content.',
        component: NasExampleColumnResizeFit,
        poster: { kind: 'frame', height: '13rem' },
        source: SOURCES['column-resize-fit']!,
      },
    ],
  },
  {
    id: 'filter-chips',
    component: NasFilterChips,
    description: 'A filter slot under each header and the filter as removable chips.',
    examples: [
      {
        id: 'filter-chips-columns',
        name: 'columns',
        caption: 'A filter per column; each chip removes its own, and Clear all removes them all.',
        component: NasExampleFilterChipsColumns,
        poster: MARKUP,
        source: SOURCES['filter-chips-columns']!,
      },
      {
        id: 'filter-chips-range',
        name: 'range',
        caption: 'Amounts from 50 up. Type a second number to close the range, or pick a date the orders are due from.',
        component: NasExampleFilterChipsRange,
        poster: { kind: 'frame', height: '21rem' },
        source: SOURCES['filter-chips-range']!,
      },
    ],
  },
  {
    id: 'cell-error',
    component: NasCellError,
    description: "A cell's error, one mark everywhere.",
    examples: [
      {
        id: 'cell-error-readings',
        name: 'readings',
        caption: 'Two readings with a problem, each explained on hover, on focus and to screen readers.',
        component: NasExampleCellErrorReadings,
        poster: MARKUP,
        source: SOURCES['cell-error-readings']!,
      },
    ],
  },
  {
    id: 'tree-rows',
    component: NasExampleTreeRowsGroups,
    description: 'Groups and trees flattened into rows with a depth, open and closed by key.',
    examples: [
      {
        id: 'tree-rows-groups',
        name: 'groups',
        caption: 'Two levels of headings, each with its tasks under it.',
        component: NasExampleTreeRowsGroups,
        poster: { kind: 'frame', height: '33rem' },
        source: SOURCES['tree-rows-groups']!,
      },
      {
        id: 'tree-rows-folders',
        name: 'folders',
        caption: 'A folder loads its files when it opens.',
        component: NasExampleTreeRowsFolders,
        poster: { kind: 'frame', height: '15.5rem' },
        source: SOURCES['tree-rows-folders']!,
      },
      {
        id: 'tree-rows-totals',
        name: 'totals',
        caption: 'Each region says how many orders it holds and what they add up to, and the foot says it for all of them.',
        component: NasExampleTreeRowsTotals,
        poster: { kind: 'frame', height: '25rem' },
        source: SOURCES['tree-rows-totals']!,
      },
      {
        id: 'tree-rows-server',
        name: 'server',
        caption: 'Open West: its first three orders load, and Show more loads the next three.',
        component: NasExampleTreeRowsServer,
        poster: { kind: 'frame', height: '24rem' },
        source: SOURCES['tree-rows-server']!,
      },
    ],
  },
  {
    id: 'columns',
    component: NasExampleColumnsReadings,
    description: 'Columns built from data at run time.',
    examples: [
      {
        id: 'columns-readings',
        name: 'readings',
        caption: 'Fifty-two measurements, each in a column, with the station column pinned.',
        component: NasExampleColumnsReadings,
        poster: { kind: 'frame', height: '12rem' },
        source: SOURCES['columns-readings']!,
      },
    ],
  },
  {
    id: 'class-accordion',
    component: NasExampleClassAccordionFaq,
    description: "daisyUI's collapse on native details elements.",
    examples: [
      {
        id: 'class-accordion-faq',
        name: 'faq',
        caption: 'Three questions. Opening one closes the others.',
        component: NasExampleClassAccordionFaq,
        poster: MARKUP,
        source: SOURCES['class-accordion-faq']!,
      },
    ],
  },
  {
    id: 'class-alert',
    component: NasExampleClassAlertStatuses,
    description: "daisyUI's alert, its words in the status's ink.",
    examples: [
      {
        id: 'class-alert-statuses',
        name: 'statuses',
        caption: 'Four soft alerts, then an outline and a dash. The text of each stays easy to read.',
        component: NasExampleClassAlertStatuses,
        poster: MARKUP,
        source: SOURCES['class-alert-statuses']!,
      },
    ],
  },
  {
    id: 'class-badge',
    component: NasExampleClassBadgeRoles,
    description: "daisyUI's badge, its words in the role's ink.",
    examples: [
      {
        id: 'class-badge-roles',
        name: 'roles',
        caption: 'Every color, in soft, outline and dash.',
        component: NasExampleClassBadgeRoles,
        poster: MARKUP,
        source: SOURCES['class-badge-roles']!,
      },
    ],
  },
  {
    id: 'class-breadcrumbs',
    component: NasExampleClassBreadcrumbsTrail,
    description: "daisyUI's breadcrumbs in a nav element.",
    examples: [
      {
        id: 'class-breadcrumbs-trail',
        name: 'trail',
        caption: 'Two links, then the current page as plain text.',
        component: NasExampleClassBreadcrumbsTrail,
        poster: MARKUP,
        source: SOURCES['class-breadcrumbs-trail']!,
      },
    ],
  },
  {
    id: 'class-button',
    component: NasExampleClassButtonRoles,
    description: "daisyUI's button, an outline's words in the role's ink.",
    examples: [
      {
        id: 'class-button-roles',
        name: 'roles',
        caption: 'A filled button, an outline, a link and a danger button, then an outline in every color.',
        component: NasExampleClassButtonRoles,
        poster: MARKUP,
        source: SOURCES['class-button-roles']!,
      },
      {
        id: 'class-button-group',
        name: 'group',
        caption: 'One button of the group is selected. Click another to select it.',
        component: NasExampleClassButtonGroup,
        poster: MARKUP,
        source: SOURCES['class-button-group']!,
      },
      {
        id: 'class-button-toggle',
        name: 'toggle',
        caption: 'Click it to turn it on. It stays on until the next click.',
        component: NasExampleClassButtonToggle,
        poster: MARKUP,
        source: SOURCES['class-button-toggle']!,
      },
      {
        id: 'class-button-loading',
        name: 'loading',
        caption: 'Click Save: a spinner shows, and more clicks do nothing until the save is done.',
        component: NasExampleClassButtonLoading,
        poster: MARKUP,
        source: SOURCES['class-button-loading']!,
      },
    ],
  },
  {
    id: 'class-card',
    component: NasExampleClassCardTable,
    description: "daisyUI's card, its scroller keeping its corners.",
    examples: [
      {
        id: 'class-card-table',
        name: 'table',
        caption: 'The table reaches both edges of the card.',
        component: NasExampleClassCardTable,
        poster: MARKUP,
        source: SOURCES['class-card-table']!,
      },
    ],
  },
  {
    id: 'class-checkbox',
    component: NasExampleClassCheckboxStates,
    description: "daisyUI's checkbox, native, with the field family's focus ring.",
    examples: [
      {
        id: 'class-checkbox-states',
        name: 'states',
        caption: "Checked, unchecked, partly checked, and one the user can't change.",
        component: NasExampleClassCheckboxStates,
        poster: MARKUP,
        source: SOURCES['class-checkbox-states']!,
      },
    ],
  },
  {
    id: 'class-file',
    component: NasExampleClassFileInput,
    description: "daisyUI's file input on a native file input.",
    examples: [
      {
        id: 'class-file-input',
        name: 'input',
        caption: 'The button opens the file picker, which offers PDF files.',
        component: NasExampleClassFileInput,
        poster: MARKUP,
        source: SOURCES['class-file-input']!,
      },
    ],
  },
  {
    id: 'class-input',
    component: NasExampleClassInputFamily,
    description: 'The field family on native inputs.',
    examples: [
      {
        id: 'class-input-family',
        name: 'family',
        caption: 'A text box, an invalid one, a text area and a native select.',
        component: NasExampleClassInputFamily,
        poster: MARKUP,
        source: SOURCES['class-input-family']!,
      },
      {
        id: 'class-input-password',
        name: 'password',
        caption: 'Type a password, then click Show to read it.',
        component: NasExampleClassInputPassword,
        poster: MARKUP,
        source: SOURCES['class-input-password']!,
      },
      {
        id: 'class-input-code',
        name: 'code',
        caption: 'One input that looks like six. A pasted code fills every box.',
        component: NasExampleClassInputCode,
        poster: MARKUP,
        source: SOURCES['class-input-code']!,
      },
      {
        id: 'class-input-slider',
        name: 'slider',
        caption: 'The arrow keys move it five at a time.',
        component: NasExampleClassInputSlider,
        poster: MARKUP,
        source: SOURCES['class-input-slider']!,
      },
    ],
  },
  {
    id: 'class-link',
    component: NasExampleClassLinkRoles,
    description: "daisyUI's link, its words in the role's ink.",
    examples: [
      {
        id: 'class-link-roles',
        name: 'roles',
        caption: 'A link in every color.',
        component: NasExampleClassLinkRoles,
        poster: MARKUP,
        source: SOURCES['class-link-roles']!,
      },
    ],
  },
  {
    id: 'class-modal',
    component: NasExampleClassModalSheet,
    description: "daisyUI's modal, a sheet on a phone.",
    examples: [
      {
        id: 'class-modal-sheet',
        name: 'sheet',
        caption: 'A dialog in the middle of a wide window, a sheet at the foot of a phone.',
        component: NasExampleClassModalSheet,
        poster: MARKUP,
        source: SOURCES['class-modal-sheet']!,
      },
    ],
  },
  {
    id: 'class-radio',
    component: NasExampleClassRadioSet,
    description: "daisyUI's radio, a native set under its legend.",
    examples: [
      {
        id: 'class-radio-set',
        name: 'set',
        caption: 'One choice of three: the arrow keys move between them.',
        component: NasExampleClassRadioSet,
        poster: MARKUP,
        source: SOURCES['class-radio-set']!,
      },
      {
        id: 'class-radio-segmented',
        name: 'segmented',
        caption: 'Radio buttons that look like one control. The arrow keys move between them.',
        component: NasExampleClassRadioSegmented,
        poster: MARKUP,
        source: SOURCES['class-radio-segmented']!,
      },
    ],
  },
  {
    id: 'class-skeleton',
    component: NasExampleClassSkeletonLines,
    description: "daisyUI's skeleton, a placeholder for content that is loading.",
    examples: [
      {
        id: 'class-skeleton-lines',
        name: 'lines',
        caption: 'Two placeholder lines where the text will be.',
        component: NasExampleClassSkeletonLines,
        poster: MARKUP,
        source: SOURCES['class-skeleton-lines']!,
      },
    ],
  },
  {
    id: 'class-stat',
    component: NasExampleClassStatFigures,
    description: "daisyUI's stats, their titles at the muted rung.",
    examples: [
      {
        id: 'class-stat-figures',
        name: 'figures',
        caption: 'Two numbers, each read out with its title.',
        component: NasExampleClassStatFigures,
        poster: MARKUP,
        source: SOURCES['class-stat-figures']!,
      },
    ],
  },
  {
    id: 'class-tab',
    component: NasExampleClassTabRow,
    description: "daisyUI's tabs, a closed tab muted.",
    examples: [
      {
        id: 'class-tab-row',
        name: 'row',
        caption: 'Tabs as links to the sections of a page, the current one marked.',
        component: NasExampleClassTabRow,
        poster: MARKUP,
        source: SOURCES['class-tab-row']!,
      },
    ],
  },
  {
    id: 'class-table',
    component: NasExampleClassTableHeader,
    description: "daisyUI's table, its header row standing apart.",
    examples: [
      {
        id: 'class-table-header',
        name: 'header',
        caption: "A header in the primary color's ink, a muted footer, and a single centered checkbox.",
        component: NasExampleClassTableHeader,
        poster: MARKUP,
        source: SOURCES['class-table-header']!,
      },
    ],
  },
  {
    id: 'class-toggle',
    component: NasExampleClassToggleSettings,
    description: "daisyUI's toggle, a native checkbox that says it is a switch.",
    examples: [
      {
        id: 'class-toggle-settings',
        name: 'settings',
        caption: 'Settings that take effect as they are switched.',
        component: NasExampleClassToggleSettings,
        poster: MARKUP,
        source: SOURCES['class-toggle-settings']!,
      },
    ],
  },
  {
    id: 'guide-forms',
    component: NasExampleGuideFormsFields,
    description: 'The examples of the Forms guide.',
    examples: [
      {
        id: 'guide-forms-fields',
        name: 'fields',
        caption: 'Click into Name and leave it empty: the field shows the error.',
        component: NasExampleGuideFormsFields,
        poster: MARKUP,
        source: SOURCES['guide-forms-fields']!,
      },
      {
        id: 'guide-forms-first-error',
        name: 'first-error',
        caption: 'Click Book with nothing filled in: focus moves to Email.',
        component: NasExampleGuideFormsFirstError,
        poster: MARKUP,
        source: SOURCES['guide-forms-first-error']!,
      },
      {
        id: 'guide-forms-checkboxes',
        name: 'checkboxes',
        caption: 'A toggle and a checkbox, each in a field. The text beside the checkbox is its label.',
        component: NasExampleGuideFormsCheckboxes,
        poster: MARKUP,
        source: SOURCES['guide-forms-checkboxes']!,
      },
      {
        id: 'guide-forms-radios',
        name: 'radios',
        caption: 'Click Continue without choosing: the field shows one error for the group.',
        component: NasExampleGuideFormsRadios,
        poster: MARKUP,
        source: SOURCES['guide-forms-radios']!,
      },
      {
        id: 'guide-forms-affixes',
        name: 'affixes',
        caption: 'A prefix, a suffix and a Show button, each inside the box of its input.',
        component: NasExampleGuideFormsAffixes,
        poster: MARKUP,
        source: SOURCES['guide-forms-affixes']!,
      },
    ],
  },
  {
    id: 'guide-tables',
    component: NasExampleGuideTablesPeople,
    description: 'The examples of the Tables guide.',
    examples: [
      {
        id: 'guide-tables-people',
        name: 'people',
        caption: 'Scroll to load more rows, click Name to sort, and click a name to open its row.',
        component: NasExampleGuideTablesPeople,
        poster: { kind: 'frame', height: '20rem' },
        source: SOURCES['guide-tables-people']!,
      },
      {
        id: 'guide-tables-page-size',
        name: 'page-size',
        caption: 'Pick 10 rows per page: the count and the pages follow.',
        component: NasExampleGuideTablesPageSize,
        poster: MARKUP,
        source: SOURCES['guide-tables-page-size']!,
      },
      {
        id: 'guide-tables-columns',
        name: 'columns',
        caption: 'Clear a checkbox: its column leaves the table.',
        component: NasExampleGuideTablesColumns,
        poster: MARKUP,
        source: SOURCES['guide-tables-columns']!,
      },
      {
        id: 'guide-tables-csv',
        name: 'csv',
        caption: 'Export to CSV downloads the rows that are loaded. The note that starts with an equals sign is escaped.',
        component: NasExampleGuideTablesCsv,
        poster: MARKUP,
        source: SOURCES['guide-tables-csv']!,
      },
      {
        id: 'guide-tables-column-menu',
        name: 'column-menu',
        caption: 'Open the three dots in a header to sort or hide its column. Columns shows it again.',
        component: NasExampleGuideTablesColumnMenu,
        poster: MARKUP,
        source: SOURCES['guide-tables-column-menu']!,
      },
      {
        id: 'guide-tables-move-rows',
        name: 'move-rows',
        caption: 'Open the three dots on a row and pick where it goes. Focus stays with the row.',
        component: NasExampleGuideTablesMoveRows,
        poster: MARKUP,
        source: SOURCES['guide-tables-move-rows']!,
      },
    ],
  },
  {
    id: 'guide-table-performance',
    component: NasExampleGuideTablePerformanceRows,
    description: 'The examples of the Table performance guide.',
    examples: [
      {
        id: 'guide-table-performance-rows',
        name: 'rows',
        caption: 'Pick 1,000,000 rows, then click a header to sort them or type to filter them.',
        component: NasExampleGuideTablePerformanceRows,
        poster: { kind: 'frame', height: '28rem' },
        source: SOURCES['guide-table-performance-rows']!,
      },
      {
        id: 'guide-table-performance-columns',
        name: 'columns',
        caption: 'Scroll both ways through 1,000 rows of 5,000 columns.',
        component: NasExampleGuideTablePerformanceColumns,
        poster: { kind: 'frame', height: '23rem' },
        source: SOURCES['guide-table-performance-columns']!,
      },
      {
        id: 'guide-table-performance-stream',
        name: 'stream',
        caption: 'Click Start: rows all over a list of 100,000 change, and the first row shows it.',
        component: NasExampleGuideTablePerformanceStream,
        poster: { kind: 'frame', height: '29rem' },
        source: SOURCES['guide-table-performance-stream']!,
      },
    ],
  },
  {
    id: 'guide-recipes',
    component: NasExampleGuideRecipesDialog,
    description: 'The examples of the Recipes guide.',
    examples: [
      {
        id: 'guide-recipes-dialog',
        name: 'dialog',
        caption: 'Click Invite: a service opens the dialog, and the page waits for the name.',
        component: NasExampleGuideRecipesDialog,
        poster: MARKUP,
        source: SOURCES['guide-recipes-dialog']!,
      },
      {
        id: 'guide-recipes-confirm',
        name: 'confirm',
        caption: 'Click Delete the tag: the service asks, and the page says what came of it.',
        component: NasExampleGuideRecipesConfirm,
        poster: MARKUP,
        source: SOURCES['guide-recipes-confirm']!,
      },
      {
        id: 'guide-recipes-compact',
        name: 'compact',
        caption: 'A smaller select. Open it: its list is smaller too.',
        component: NasExampleGuideRecipesCompact,
        poster: MARKUP,
        source: SOURCES['guide-recipes-compact']!,
      },
      {
        id: 'guide-recipes-disabled',
        name: 'disabled',
        caption: 'Move focus to Delete with Tab: the tooltip says why it does nothing.',
        component: NasExampleGuideRecipesDisabled,
        poster: MARKUP,
        source: SOURCES['guide-recipes-disabled']!,
      },
      {
        id: 'guide-recipes-form-error',
        name: 'form-error',
        caption: 'Click Save with no name: the form says what is wrong at its top.',
        component: NasExampleGuideRecipesFormError,
        poster: MARKUP,
        source: SOURCES['guide-recipes-form-error']!,
      },
      {
        id: 'guide-recipes-panel',
        name: 'panel',
        caption: 'Click Assistant to hide the panel and show it again. Drag the divider, or click it for its sizes.',
        component: NasExampleGuideRecipesPanel,
        poster: { kind: 'frame', height: '18rem' },
        source: SOURCES['guide-recipes-panel']!,
      },
      {
        id: 'guide-recipes-links',
        name: 'links',
        caption: 'A card for each page. The cards rearrange to fit the width.',
        component: NasExampleGuideRecipesLinks,
        poster: { kind: 'frame', height: '22rem' },
        source: SOURCES['guide-recipes-links']!,
      },
    ],
  },
];

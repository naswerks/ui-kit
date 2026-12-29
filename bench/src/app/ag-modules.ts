import { AllCommunityModule, ModuleRegistry } from 'ag-grid-community';
import '@parts/ag-enterprise';

// Every Community module, as AG Grid's own start page registers them. The page that weighs the JavaScript registers only the
// modules a table needs (size/ag.ts).
ModuleRegistry.registerModules([AllCommunityModule]);

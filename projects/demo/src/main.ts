import { bootstrapApplication } from '@angular/platform-browser';
import { DemoRoot } from './app/demo-root';
import { appConfig } from './app/app.config';

bootstrapApplication(DemoRoot, appConfig).catch((error: unknown) => console.error(error));

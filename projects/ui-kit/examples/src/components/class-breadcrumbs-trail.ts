import { ChangeDetectionStrategy, Component } from '@angular/core';

/** daisyUI's `breadcrumbs` in a nav element: two links, then the current page. */
@Component({
  selector: 'nas-example-class-breadcrumbs-trail',
  templateUrl: './class-breadcrumbs-trail.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleClassBreadcrumbsTrail {}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasDashboardFrame } from '@naswerks/ui-kit/layouts';

/** A page of links to other pages, as the dashboard layout with a card for each link. */
@Component({
  selector: 'nas-example-guide-recipes-links',
  imports: [NasDashboardFrame],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './guide-recipes-links.html',
})
export class NasExampleGuideRecipesLinks {
  protected readonly links: readonly { readonly id: string; readonly title: string; readonly about: string }[] = [
    { id: 'people', title: 'People', about: 'Invite, remove and change roles.' },
    { id: 'billing', title: 'Billing', about: 'Plans, invoices and payment methods.' },
    { id: 'sign-in', title: 'Sign-in', about: 'Passwords and single sign-on.' },
    { id: 'audit', title: 'Audit log', about: 'Who changed what, and when.' },
  ];
}

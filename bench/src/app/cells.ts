import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** A status drawn as a badge: a cell that is an Angular component, in the kit's table. */
@Component({ selector: 'bench-badge', templateUrl: './badge.html', changeDetection: ChangeDetectionStrategy.OnPush })
export class BadgeCell {
  readonly text = input('');
}

/** A name drawn as a link: a cell that is an Angular component, in the kit's table. */
@Component({ selector: 'bench-link', templateUrl: './link.html', changeDetection: ChangeDetectionStrategy.OnPush })
export class LinkCell {
  readonly text = input('');
  readonly to = input('');
}

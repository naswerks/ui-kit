import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasAvatar } from '@naswerks/ui-kit';

/** A picture, and initials where there is none or it does not load, in the three sizes. */
@Component({
  selector: 'nas-example-avatar-sizes',
  imports: [NasAvatar],
  templateUrl: './avatar-sizes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleAvatarSizes {
  protected readonly picture =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' fill='%2394a3b8'/%3E%3Ccircle cx='20' cy='16' r='7' fill='%23e2e8f0'/%3E%3Cpath d='M6 38c2-9 8-13 14-13s12 4 14 13' fill='%23e2e8f0'/%3E%3C/svg%3E";
  /** A picture that cannot be drawn: its initials stand in. */
  protected readonly broken = 'data:image/png;base64,AAAA';
}

import { ChangeDetectionStrategy, Component } from '@angular/core';
import { NasField, NasFieldInput } from '@naswerks/ui-kit/forms/field';
import { NasSettingsFrame } from '@naswerks/ui-kit/layouts';

/** A settings page. */
@Component({
  selector: 'nas-example-settings-frame-profile',
  imports: [NasSettingsFrame, NasField, NasFieldInput],
  templateUrl: './settings-frame-profile.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleSettingsFrameProfile {
  protected readonly trail = [{ label: 'Profiles', route: '/profiles' }];
}

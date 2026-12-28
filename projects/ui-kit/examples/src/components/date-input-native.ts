import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The browser's own date input, in a fieldset with a label. */
@Component({
  selector: 'nas-example-date-input-native',
  templateUrl: './date-input-native.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NasExampleDateInputNative {}

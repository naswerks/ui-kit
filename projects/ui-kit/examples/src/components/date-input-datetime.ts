import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The browser's own input for a date and a time, with daisyUI's `input` class. */
@Component({
  selector: 'nas-example-date-input-datetime',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './date-input-datetime.html',
})
export class NasExampleDateInputDatetime {}

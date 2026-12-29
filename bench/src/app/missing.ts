import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Stands where a case needs a part the kit under test does not have. The runner opens no such page; a person who does reads why. */
@Component({ selector: 'bench-missing', templateUrl: './missing.html', changeDetection: ChangeDetectionStrategy.OnPush })
export class Missing {}

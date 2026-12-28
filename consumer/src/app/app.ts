import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { NasFooter, NasNavbar, NasShell, NasSidebar } from '@naswerks/ui-kit/shell';
import { NasThemeMenu } from '@naswerks/ui-kit/theme';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet, NasShell, NasSidebar, NasNavbar, NasFooter, NasThemeMenu],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}

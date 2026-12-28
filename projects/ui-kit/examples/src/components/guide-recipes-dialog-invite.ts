import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  EnvironmentInjector,
  Injectable,
  afterNextRender,
  createComponent,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NasDialog } from '@naswerks/ui-kit';

/** The dialog a service opens: it asks for a name. */
@Component({
  selector: 'app-invite-dialog',
  imports: [NasDialog],
  templateUrl: './guide-recipes-dialog-invite.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InviteDialog {
  /** The team the person joins. */
  readonly team = input.required<string>();
  /** The dialog closed: the name to invite, or null. */
  readonly settled = output<string | null>();

  protected readonly dialog = viewChild.required(NasDialog);
  protected readonly name = signal('');
  protected answer: string | null = null;

  /** Opens the dialog. */
  show(): void {
    this.dialog().show();
  }

  protected invite(): void {
    this.answer = this.name().trim() || null;
    this.dialog().close();
  }
}

/** Opens the dialog from code, and waits for its result. */
@Injectable({ providedIn: 'root' })
export class Invite {
  private readonly app = inject(ApplicationRef);
  private readonly injector = inject(EnvironmentInjector);
  private readonly page = inject(DOCUMENT);

  /** Asks for a name. Returns it once the dialog has closed, or null if nobody was invited. */
  ask(team: string): Promise<string | null> {
    return new Promise((answer) => {
      const ref = createComponent(InviteDialog, { environmentInjector: this.injector });
      ref.setInput('team', team);
      ref.instance.settled.subscribe((name) => {
        answer(name);
        ref.destroy();
      });
      // On the page and in the application's change detection, then open once it is drawn.
      this.page.body.append(ref.location.nativeElement);
      this.app.attachView(ref.hostView);
      afterNextRender(() => ref.instance.show(), { injector: ref.injector });
    });
  }
}

import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NasListFrame } from './list-frame';
import { NasMessageFrame } from './message-frame';
import { NasPageState, pageStateOf } from './page-state';
import { NasSettingsFrame } from './settings-frame';

@Component({
  imports: [NasListFrame, NasSettingsFrame, NasMessageFrame, NasPageState],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <nas-list-frame heading="Invoices" testId="invoices">
      <button frame-actions type="button" class="btn btn-primary btn-sm">New invoice</button>
      <input frame-toolbar class="input input-sm" aria-label="Search invoices" />
      <div frame-selection>2 picked</div>
      <p frame-footer>12 invoices</p>
      <nas-page-state
        [hasData]="rows().length > 0"
        [loading]="loading()"
        [error]="error()"
        [denied]="denied()"
        [answered]="answered()"
        testId="list"
        (retry)="retried = retried + 1"
      >
        <ul>
          <li>Invoice one</li>
        </ul>
        <button state-action type="button" class="btn btn-primary">Add the first</button>
      </nas-page-state>
    </nas-list-frame>
    <nas-settings-frame heading="Profile" [breadcrumbs]="[{ label: 'Settings', route: '/settings' }]" testId="profile">
      <button frame-actions type="button" class="btn btn-primary btn-sm">Save</button>
      <p>Fields</p>
    </nas-settings-frame>
    <nas-message-frame text="This record is gone." glyph="warning" role="alert" testId="gone">
      <a frame-actions class="btn btn-sm" href="#list">Back to the list</a>
    </nas-message-frame>
  `,
})
class Pages {
  readonly rows = signal<string[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly denied = signal(false);
  readonly answered = signal(true);
  retried = 0;
}

/**
 * THE PAGE FRAMES AND THE PAGE STATE: each frame draws its slots; the page state keeps the data during a refetch, waits until the
 * read has answered, says a failure with Retry, and draws a refusal apart from an empty answer.
 */
describe('./layouts', () => {
  it('pageStateOf: a refusal first, then data in hand, a read in flight, its failure, and empty only for an answer', () => {
    expect(pageStateOf({ hasData: true, loading: true, denied: true })).toBe('denied');
    expect(pageStateOf({ hasData: true, loading: true, error: 'down' })).toBe('content');
    expect(pageStateOf({ hasData: false, loading: true, error: 'down' })).toBe('loading');
    expect(pageStateOf({ hasData: false, loading: false, error: 'down' })).toBe('error');
    expect(pageStateOf({ hasData: false, loading: false, answered: false })).toBe('loading');
    expect(pageStateOf({ hasData: false, loading: false })).toBe('empty');
  });

  it('draws each arm, keeps the data during a refetch, and a refusal is apart from empty', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Pages);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const state = () => el.querySelector('nas-page-state')!.getAttribute('data-state');
    const set = (change: () => void) => {
      change();
      fixture.detectChanges();
    };
    expect(state()).toBe('empty');
    expect(el.querySelector('[data-testid="list-empty"]')?.getAttribute('role')).toBe('status');
    expect(el.querySelector('[data-testid="list-empty"]')?.textContent).toContain('Add the first');
    set(() => fixture.componentInstance.denied.set(true));
    expect(state()).toBe('denied');
    expect(el.querySelector('[data-testid="list-denied"]')?.textContent).toContain("You don't have access to this page");
    expect(el.querySelector('[data-testid="list-empty"]')).toBeNull();
    set(() => {
      fixture.componentInstance.denied.set(false);
      fixture.componentInstance.error.set('The invoices could not be read.');
    });
    expect(state()).toBe('error');
    el.querySelector<HTMLButtonElement>('[data-testid="list-error-retry"]')!.click();
    expect(fixture.componentInstance.retried).toBe(1);
    set(() => {
      fixture.componentInstance.error.set(null);
      fixture.componentInstance.rows.set(['Invoice one']);
      fixture.componentInstance.loading.set(true);
    });
    expect(state(), 'a refetch never blanks the data').toBe('content');
    expect(el.querySelector('nas-page-state ul')).not.toBeNull();
    set(() => {
      fixture.componentInstance.rows.set([]);
      fixture.componentInstance.loading.set(false);
      fixture.componentInstance.answered.set(false);
    });
    expect(state(), 'never answered is waiting').toBe('loading');
  });

  it('each frame draws its slots: the title, its acts, the toolbar, the selection, the body; the message frame its role', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Pages);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const list = el.querySelector('nas-list-frame')!;
    expect(list.querySelector('h1')?.textContent).toContain('Invoices');
    expect(list.querySelector('[data-part="frame-toolbar"] input')).not.toBeNull();
    expect(list.querySelector('[data-part="frame-selection"]')?.textContent).toContain('2 picked');
    expect(list.querySelector('[data-part="frame-body"] nas-page-state')).not.toBeNull();
    const footer = list.querySelector('[data-part="frame-footer"]')!;
    expect(footer.textContent).toContain('12 invoices');
    expect(footer.previousElementSibling?.getAttribute('data-part'), 'under the list, outside what scrolls').toBe('frame-body');
    expect(list.textContent).toContain('New invoice');
    const settings = el.querySelector('nas-settings-frame')!;
    expect(settings.querySelector('h1')?.textContent).toContain('Profile');
    expect(settings.textContent).toContain('Save');
    const gone = el.querySelector('[data-testid="gone"]')!;
    expect(gone.getAttribute('role')).toBe('alert');
    expect(gone.querySelector('nas-glyph[data-glyph="warning"]')).not.toBeNull();
    expect(gone.querySelector('[data-part="message-action"] a')).not.toBeNull();
  });
});

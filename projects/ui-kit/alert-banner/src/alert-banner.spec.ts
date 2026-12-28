import { ChangeDetectionStrategy, Component, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import { NasAlertBanner, type NasAlertKind } from './alert-banner';

/** A page's banner, its margin written at the use. */
@Component({
  imports: [NasAlertBanner],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-alert-banner
    class="mb-4"
    [kind]="type()"
    [message]="message()"
    [retryable]="true"
    actionLabel="Try again"
    (retry)="retries.set(retries() + 1)"
  />`,
})
class BannerHost {
  readonly type = signal<NasAlertKind>('warning');
  readonly message = signal<string | null>('Your account has no role in this app.');
  readonly retries = signal(0);
}

/**
 * THE BANNER: it speaks for itself — an `alert` for an error, a `status` for a warning
 * or a note —, its drawings are aria-hidden, its button a `type="button"`; a warning shows a warning (a triangle), never a
 * padlock; a block whose margin is its use's, hidden when it has nothing to say.
 */
describe('nas-alert-banner', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  const render = async () => {
    const fixture = TestBed.createComponent(BannerHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    return { el, host: fixture.componentInstance, banner: el.querySelector('nas-alert-banner') as HTMLElement, settle };
  };

  it('an error is an alert; a warning and a note are a status', async () => {
    const { host, banner, settle } = await render();
    const roles: [NasAlertKind, string | null][] = [];
    for (const type of ['error', 'warning', 'info'] as NasAlertKind[]) {
      host.type.set(type);
      await settle();
      roles.push([type, banner.getAttribute('role')]);
    }
    expect(roles).toEqual([
      ['error', 'alert'],
      ['warning', 'status'],
      ['info', 'status'],
    ]);
  });

  it('every drawing is aria-hidden, and the button is a type="button" that retries', async () => {
    const { host, banner, settle } = await render();
    for (const type of ['error', 'warning', 'info'] as NasAlertKind[]) {
      host.type.set(type);
      await settle();
      const drawings = [...banner.querySelectorAll('nas-glyph')];
      expect(drawings.length, type).toBe(1);
      expect(
        drawings.every((svg) => svg.getAttribute('aria-hidden') === 'true'),
        type,
      ).toBe(true);
    }
    const button = banner.querySelector('button') as HTMLButtonElement;
    expect([button.getAttribute('type'), button.textContent?.trim()]).toEqual(['button', 'Try again']);
    button.click();
    expect(host.retries()).toBe(1);
  });

  it('a warning shows a warning: a triangle with its stroke and dot, never a padlock', async () => {
    const { banner } = await render();
    const warning = banner.querySelector('nas-glyph[data-glyph="warning"] path')?.getAttribute('d') ?? '';
    expect(warning).not.toBe('');
    // No padlock's shackle (an arc) or body (a rounded box).
    expect(warning).not.toContain('a4 4 0 00-8 0');
  });

  it("a block whose margin is its use's; no message, hidden — so the margin leaves no space", async () => {
    const { host, banner, settle } = await render();
    expect([banner.classList.contains('block'), banner.classList.contains('mb-4'), banner.hasAttribute('hidden')]).toEqual([
      true,
      true,
      false,
    ]);
    expect(banner.querySelector('.alert')?.className, 'no margin of its own').not.toMatch(/\bm[btlrxy]?-/);
    host.message.set(null);
    await settle();
    expect(banner.hasAttribute('hidden')).toBe(true);
    expect(banner.querySelector('.alert')).toBeNull();
  });

  it('a site banner sits on the stacking scale, over the dock and level with the menus and the toasts', () => {
    const fixture = TestBed.createComponent(NasAlertBanner);
    fixture.componentRef.setInput('look', 'site');
    fixture.componentRef.setInput('message', 'The server is restarting');
    fixture.detectChanges();
    const box = (fixture.nativeElement as HTMLElement).querySelector('.alert')!;
    expect([...box.classList].filter((name) => name.startsWith('z-'))).toEqual(['z-(--nas-z-menu)']);
  });

  it('renders as its golden: a warning with its retry', async () => {
    const { el } = await render();
    expectGolden(goldenPath('ui', 'alert-banner--warning-retry.html'), serializeForGolden(el));
  });
});

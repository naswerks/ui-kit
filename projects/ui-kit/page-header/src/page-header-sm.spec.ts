import { TestBed } from '@angular/core/testing';
import { Component, provideZonelessChangeDetection, signal, ChangeDetectionStrategy } from '@angular/core';
import { provideRouter } from '@angular/router';
import { fakeScreen, NAS_DESKTOP, type NasFakeScreen } from '@naswerks/ui-kit/testing';
import { NasPageHeader } from './page-header';

/** A compact record header: `sm`, the trail leading the name, the name renamable. */
@Component({
  imports: [NasPageHeader],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: ` <nas-page-header
    [heading]="title()"
    size="sm"
    [inlineTrail]="true"
    [renamable]="renamable()"
    renameLabel="Report name"
    testId="report-title"
    [renameBusy]="busy()"
    [renameRefusal]="refusal()"
    (rename)="onRename($event)"
    [breadcrumbs]="[{ label: 'Reports', route: '/reports' }, { label: title() }]"
  >
    <span page-badges class="badge badge-sm" data-testid="beside">running</span>
  </nas-page-header>`,
})
class SmallHost {
  readonly title = signal('Quarterly report — draft');
  readonly renamable = signal(true);
  readonly busy = signal(false);
  readonly refusal = signal<string | null>(null);
  readonly renames: (string | null)[] = [];
  onRename(name: string | null): void {
    this.renames.push(name);
    this.busy.set(true);
    queueMicrotask(() => {
      this.title.set(name ?? 'the topic');
      this.busy.set(false);
    });
  }
}

/**
 * the page header's `sm` and `[renamable]`. `md` and `lg` are held byte for byte by the goldens taken
 * before this change (`projection.golden.spec.ts`); these are the new branches.
 */
describe('nas-page-header — sm and [renamable]', () => {
  let screen: NasFakeScreen;
  afterEach(() => screen.restore());

  async function render() {
    screen = fakeScreen(NAS_DESKTOP);
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideRouter([])] });
    const fixture = TestBed.createComponent(SmallHost);
    const settle = async () => {
      for (let i = 0; i < 3; i++) {
        fixture.detectChanges();
        await fixture.whenStable();
      }
    };
    await settle();
    return { fixture, host: fixture.componentInstance, el: fixture.nativeElement as HTMLElement, settle };
  }

  it('sm: one h1 at text-base font-semibold, the crumbs at text-sm, the title row taking the room beside the actions', async () => {
    const { el, host, settle } = await render();
    host.renamable.set(false);
    await settle();
    const h1s = el.querySelectorAll('h1');
    expect(h1s.length, 'one title').toBe(1);
    expect([...h1s[0].classList]).toEqual(expect.arrayContaining(['text-base', 'font-semibold', 'truncate', 'min-w-0']));
    expect(el.querySelector('a[href="/reports"]')?.classList.contains('text-sm'), 'the crumb at the small size').toBe(true);
    const row = h1s[0].parentElement as HTMLElement;
    expect([...row.classList], 'the row wraps and takes the room').toEqual(expect.arrayContaining(['flex-wrap', 'min-w-0', 'flex-1']));
  });

  it('renamable: the one h1 holds the name as its rename control, and the header emits the trimmed name', async () => {
    const { el, host, settle } = await render();
    const h1s = el.querySelectorAll('h1');
    expect(h1s.length, 'one title, the control inside it').toBe(1);
    const name = h1s[0].querySelector('[data-testid="report-title"]') as HTMLButtonElement;
    expect(name?.getAttribute('aria-label')).toBe('Rename Quarterly report — draft');
    expect(el.querySelector('nas-editable-title')?.classList.contains('text-base'), "at the header's size").toBe(true);

    name.click();
    await settle();
    const field = el.querySelector('[data-testid="report-title-input"]') as HTMLInputElement;
    expect(field.getAttribute('aria-label')).toBe('Report name');
    field.value = '  Board summary ';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await settle();
    expect(host.renames).toEqual(['Board summary']);
    expect(el.querySelector('h1')?.textContent?.trim(), 'the name moved').toBe('Board summary');
  });

  it('a refusal shows under the field, in the header', async () => {
    const { el, host, settle } = await render();
    host.onRename = function (this: SmallHost, name: string | null) {
      this.renames.push(name);
      this.refusal.set('title-too-long');
    };
    (el.querySelector('[data-testid="report-title"]') as HTMLButtonElement).click();
    await settle();
    const field = el.querySelector('[data-testid="report-title-input"]') as HTMLInputElement;
    field.value = 'x';
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await settle();
    expect(el.querySelector('nas-page-header [data-part="title-refusal"] code')?.textContent).toBe('title-too-long');
    expect(el.querySelector('[data-testid="report-title-input"]'), 'the field stays').not.toBeNull();
  });

  it('CONTROL — not renamable, no control: the title is text (the pair disagrees)', async () => {
    const { el, host, settle } = await render();
    host.renamable.set(false);
    await settle();
    expect(el.querySelector('[data-testid="report-title"]')?.tagName, 'the test id on the heading itself').toBe('H1');
    expect(el.querySelector('nas-editable-title')).toBeNull();
    expect(el.querySelector('button[data-part="title-button"]')).toBeNull();
  });
});

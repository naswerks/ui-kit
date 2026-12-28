import { ChangeDetectionStrategy, Component, TemplateRef, computed, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import type { NasMenuItem } from '@naswerks/ui-kit/forms/common';
import { NasContextMenu } from './context-menu';
import { NasMenu } from './menu';

@Component({ template: '' })
class Page {}

@Component({
  imports: [NasMenu, NasContextMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #dot><b data-part="own-icon">•</b></ng-template>
    <nas-menu label="View" [items]="items()" testId="view" (picked)="pick($event)" />
    <div tabindex="0" data-testid="card" [nasContextMenu]="items()" nasContextMenuTestId="card-menu" (picked)="pick($event)">A card</div>
  `,
})
class Host {
  readonly dot = viewChild.required<TemplateRef<unknown>>('dot');
  readonly wrap = signal(true);
  readonly density = signal('cozy');
  readonly picked: string[] = [];
  readonly items = computed((): NasMenuItem[] => [
    { id: 'wrap', label: 'Wrap lines', mark: 'checkbox', checked: this.wrap(), separator: true },
    { id: 'cozy', label: 'Cozy', group: 'Density', mark: 'radio', checked: this.density() === 'cozy' },
    { id: 'compact', label: 'Compact', group: 'Density', mark: 'radio', checked: this.density() === 'compact', separator: true },
    { id: 'open', label: 'Open reports', route: '/reports?state=open#top', icon: this.dot() },
    { id: 'help', label: 'Help', href: 'https://example.com/help' },
    { id: 'off', label: 'Archive', route: '/archive', disabled: true },
    { id: 'more', label: 'More', separator: true, items: [{ id: 'grid', label: 'Grid', group: 'Show', mark: 'checkbox' }] },
  ]);

  pick(id: string): void {
    this.picked.push(id);
    if (id === 'wrap') this.wrap.update((on) => !on);
    if (id === 'cozy' || id === 'compact') this.density.set(id);
  }
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}
const key = (target: EventTarget, name: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};
const by = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** What a menu's rows can be beside actions: choices, links, rows under a heading, and rows with a rule after them. */
describe('nas-menu: choices, links, headings and rules', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'reports', component: Page },
          { path: 'archive', component: Page },
        ]),
      ],
    }),
  );

  const render = async (open = 'view') => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    if (open === 'view') by('view')!.click();
    else by('card')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 9, clientY: 9 }));
    await settle(fixture);
    return { fixture, host: fixture.componentInstance, done: () => fixture.nativeElement.remove() };
  };

  it('each row says what it is: a checkbox, the radios of a named group, links, and separators between them', async () => {
    const { done } = await render();
    const menu = by('view-panel')!;
    const row = (id: string) => by(`view-option-${id}`)!;
    expect(['wrap', 'cozy', 'compact', 'open', 'help', 'off'].map((id) => row(id).getAttribute('role'))).toEqual([
      'menuitemcheckbox',
      'menuitemradio',
      'menuitemradio',
      'menuitem',
      'menuitem',
      'menuitem',
    ]);
    expect(['wrap', 'cozy', 'compact', 'help'].map((id) => row(id).getAttribute('aria-checked'))).toEqual(['true', 'true', 'false', null]);
    const group = row('cozy').closest('[role="group"]')!;
    expect(group.getAttribute('aria-label')).toBe('Density');
    expect(group.querySelector('[aria-hidden="true"]')?.textContent?.trim(), 'the heading, drawn').toBe('Density');
    expect(row('compact').closest('[role="group"]')).toBe(group);
    expect(row('open').closest('[role="group"]')).toBeNull();
    const separators = [...menu.querySelectorAll('[role="separator"]')];
    expect(separators, 'none after the last row').toHaveLength(2);
    expect(separators[0]!.previousElementSibling).toBe(row('wrap'));
    expect(separators[1]!.previousElementSibling, 'after the group, not in it').toBe(group);
    done();
  });

  it('a checkbox draws its box, a radio its check, and an icon may be a template', async () => {
    const { done } = await render();
    expect((by('view-option-wrap')!.querySelector('input[type="checkbox"]') as HTMLInputElement).checked).toBe(true);
    expect(by('view-option-cozy')!.querySelector('nas-glyph[data-glyph="check"]')).not.toBeNull();
    expect(by('view-option-compact')!.querySelector('nas-glyph[data-glyph="check"]')).toBeNull();
    expect(by('view-option-open')!.querySelector('[data-part="menu-icon"] [data-part="own-icon"]')?.textContent).toBe('•');
    done();
  });

  it('a press or Enter on a choice tells its id and closes the menu; Space tells it and leaves the menu open', async () => {
    const { fixture, host, done } = await render();
    const wrap = by('view-option-wrap')!;
    wrap.focus();
    const space = key(wrap, ' ');
    await settle(fixture);
    expect(space.defaultPrevented, 'the page does not scroll').toBe(true);
    expect([host.picked, !!by('view-panel')]).toEqual([['wrap'], true]);
    expect(by('view-option-wrap')!.getAttribute('aria-checked'), 'the host answered with new items').toBe('false');
    expect(document.activeElement, 'focus stays on the row').toBe(by('view-option-wrap'));
    key(by('view-option-wrap')!, 'Enter');
    await settle(fixture);
    expect([host.picked, !!by('view-panel')]).toEqual([['wrap', 'wrap'], false]);
    by('view')!.click();
    await settle(fixture);
    by('view-option-compact')!.click();
    await settle(fixture);
    expect([host.density(), !!by('view-panel')]).toEqual(['compact', false]);
    done();
  });

  it("a page's row is a link with its whole address; a press, Enter or Space opens it and closes the menu", async () => {
    const { fixture, host, done } = await render();
    const router = TestBed.inject(Router);
    for (const press of [(row: HTMLElement) => row.click(), (row: HTMLElement) => key(row, 'Enter'), (row: HTMLElement) => key(row, ' ')]) {
      await router.navigateByUrl('/');
      if (!by('view-panel')) by('view')!.click();
      await settle(fixture);
      const row = by('view-option-open')!;
      expect([row.tagName, row.getAttribute('href')]).toEqual(['A', '/reports?state=open#top']);
      row.focus();
      press(row);
      await settle(fixture);
      expect(router.url).toBe('/reports?state=open#top');
      expect(by('view-panel')).toBeNull();
    }
    expect(host.picked).toEqual(['open', 'open', 'open']);
    done();
  });

  it('a modified press is left to the browser, which opens a tab of its own: this page stays', async () => {
    const { done } = await render();
    const router = TestBed.inject(Router);
    const row = by('view-option-open')!;
    // Stops jsdom's own navigation, after every listener of the kit's has run.
    const heard: boolean[] = [];
    document.addEventListener(
      'click',
      (event) => {
        heard.push(event.defaultPrevented);
        event.preventDefault();
      },
      { once: true },
    );
    const enter = key(row, 'Enter', { ctrlKey: true });
    expect(enter.defaultPrevented, "Ctrl and Enter is the browser's").toBe(false);
    row.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    expect(heard).toEqual([false]);
    expect(router.url).toBe('/');
    done();
  });

  it("another site's row is a plain link; a disabled link goes nowhere", async () => {
    const { fixture, host, done } = await render();
    expect(by('view-option-help')!.getAttribute('href')).toBe('https://example.com/help');
    const off = by('view-option-off')!;
    expect([off.getAttribute('aria-disabled'), off.getAttribute('href')]).toEqual(['true', null]);
    off.click();
    key(off, 'Enter');
    await settle(fixture);
    expect([TestBed.inject(Router).url, host.picked, !!by('view-panel')]).toEqual(['/', [], true]);
    done();
  });

  it('a key held down since it opened the menu presses nothing', async () => {
    const { fixture, host, done } = await render();
    for (const id of ['wrap', 'open']) {
      const held = key(by(`view-option-${id}`)!, 'Enter', { repeat: true });
      expect(held.defaultPrevented, id).toBe(true);
    }
    await settle(fixture);
    expect([host.picked, !!by('view-panel')]).toEqual([[], true]);
    done();
  });

  it('the arrows walk every row, through a group and past a separator; a letter goes to its row, and a space inside the letters is one', async () => {
    const { fixture, done } = await render();
    const walked: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      walked.push(document.activeElement!.getAttribute('data-action'));
      key(document.activeElement!, 'ArrowDown');
      await settle(fixture);
    }
    expect(walked).toEqual(['wrap', 'cozy', 'compact', 'open']);
    for (const letter of ['w', 'r', 'a', 'p', ' ', 'l']) key(document.activeElement!, letter);
    await settle(fixture);
    expect(document.activeElement).toBe(by('view-option-wrap'));
    expect(by('view-option-wrap')!.getAttribute('aria-checked'), 'the space ticked nothing').toBe('true');
    done();
  });

  it('a choice in a submenu, pressed with Space, leaves every menu open', async () => {
    const { fixture, host, done } = await render();
    by('view-option-more')!.focus();
    key(by('view-option-more')!, 'ArrowRight');
    await settle(fixture);
    key(by('view-option-grid')!, ' ');
    await settle(fixture);
    expect(host.picked).toEqual(['grid']);
    expect([!!by('view-panel'), by('view-option-more')!.getAttribute('aria-expanded')]).toEqual([true, 'true']);
    done();
  });

  it('the same rows on a right-click: a choice pressed with Space is drawn changed in the open menu', async () => {
    const { fixture, host, done } = await render('card');
    const wrap = by('card-menu-option-wrap')!;
    wrap.focus();
    key(wrap, ' ');
    await settle(fixture);
    expect([host.picked, by('card-menu-option-wrap')!.getAttribute('aria-checked')]).toEqual([['wrap'], 'false']);
    done();
  });
});

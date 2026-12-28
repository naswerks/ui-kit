import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  provideZonelessChangeDetection,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasDialog } from '@naswerks/ui-kit/dialog';
import { NAS_EXAMPLE_THEME, type NasThemeDefinition } from '@naswerks/ui-kit/engine';
import { expectGolden, goldenPath, serializeForGolden } from '../../test-support/dom-golden';
import { provideThemes } from './provide-themes';
import { NasThemeRegion } from './region';
import { NAS_THEME_KEYS, NasThemeState } from './state';
import { NAS_STORAGE_PREFIX, NasStorage } from './storage';
import { NasThemeMenu } from './theme-menu';

const SOFT: NasThemeDefinition = { ...NAS_EXAMPLE_THEME, id: 'nas-invented-soft', name: 'Soft', soft: true };
const html = () => document.documentElement;

/** A storage held in memory, seeded with what a browser saved, so a spec reads and writes the keys a person's browser would. */
function memoryStorage(seed: Record<string, string> = {}) {
  const kept = new Map(Object.entries(seed));
  const storage: NasStorage = { read: (key) => kept.get(key) ?? null, write: (key, value) => void kept.set(key, value) };
  return { storage, kept };
}

function start(providers: (Provider | EnvironmentProviders)[], seed: Record<string, string> = {}) {
  const { storage, kept } = memoryStorage(seed);
  TestBed.configureTestingModule({
    providers: [provideZonelessChangeDetection(), { provide: NasStorage, useValue: storage }, ...providers],
  });
  const state = TestBed.inject(NasThemeState);
  TestBed.tick();
  return { state, kept, settle: () => TestBed.tick() };
}

afterEach(() => {
  html().removeAttribute('data-theme');
  html().removeAttribute('data-scheme');
});

describe("the theme's state as signals, on the keys the NGXS add-on writes", () => {
  it("starts with no choice: the default shown, the system's scheme followed, nothing saved", () => {
    const { state, kept } = start([provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] })]);
    expect([state.theme(), state.shownTheme(), state.scheme(), state.shownScheme()]).toEqual([null, 'nas-example', null, 'light']);
    expect(kept.size).toBe(0);
  });

  it('keeps a choice under nasLayout.theme and nasLayout.scheme as JSON, as the storage plugin does', () => {
    const { state, kept } = start([provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] })]);
    state.setTheme('dark');
    state.setScheme('darker');
    expect(kept.get(NAS_THEME_KEYS.theme)).toBe('"dark"');
    expect(kept.get(NAS_THEME_KEYS.scheme)).toBe('"darker"');
    state.setScheme(null);
    expect(kept.get(NAS_THEME_KEYS.scheme)).toBe('null');
  });

  it('reads a saved choice back; an id no theme or resolver claims, and a value that is not JSON, are no choice', () => {
    const plain = { plain: ['light', 'dark'], resolve: (saved: string) => (saved === 'nas-retired' ? 'nas-example' : null) };
    expect(
      start([provideThemes([NAS_EXAMPLE_THEME], plain)], { 'nasLayout.theme': '"dark"', 'nasLayout.scheme': '"dark"' }).state.theme(),
    ).toBe('dark');
    TestBed.resetTestingModule();
    expect(start([provideThemes([NAS_EXAMPLE_THEME], plain)], { 'nasLayout.theme': '"nas-retired"' }).state.theme()).toBe('nas-example');
    TestBed.resetTestingModule();
    expect(start([provideThemes([NAS_EXAMPLE_THEME], plain)], { 'nasLayout.theme': '"nas-gone"' }).state.theme()).toBeNull();
    TestBed.resetTestingModule();
    const garbled = start([provideThemes([NAS_EXAMPLE_THEME], plain)], { 'nasLayout.theme': 'nas-example', 'nasLayout.scheme': '"sepia"' });
    expect([garbled.state.theme(), garbled.state.scheme()]).toEqual([null, null]);
  });

  it('flips Light and Dark from the scheme on screen', () => {
    const { state } = start([provideThemes([NAS_EXAMPLE_THEME])]);
    state.toggleScheme();
    expect(state.scheme()).toBe('dark');
    state.setScheme('darker');
    state.toggleScheme();
    expect(state.scheme()).toBe('light');
  });
});

describe("the browser's own storage", () => {
  const PLAIN = { plain: ['light', 'dark'] };
  /** The state on the browser's own storage, as an application with no storage of its own has it. */
  function onLocalStorage(providers: Provider[] = []) {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideThemes([NAS_EXAMPLE_THEME], PLAIN), ...providers],
    });
    const state = TestBed.inject(NasThemeState);
    TestBed.tick();
    return state;
  }
  /** What a browser tells this tab when another tab of the origin writes a key. */
  function writtenElsewhere(key: string, value: string) {
    localStorage.setItem(key, value);
    window.dispatchEvent(new StorageEvent('storage', { key, newValue: value, storageArea: localStorage }));
    TestBed.tick();
  }
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('a theme and a scheme picked in another tab show in this one; another key changes nothing', () => {
    const state = onLocalStorage();
    writtenElsewhere('nasLayout.scheme', '"dark"');
    expect([state.scheme(), html().getAttribute('data-scheme')]).toEqual(['dark', 'dark']);
    writtenElsewhere('nasLayout.theme', '"light"');
    expect([state.theme(), html().getAttribute('data-theme')]).toEqual(['light', 'light']);
    writtenElsewhere('theme', '"dark"');
    expect(state.theme()).toBe('light');
  });

  it('storage cleared in another tab is no choice here, and the state stops listening when the application ends', () => {
    const state = onLocalStorage();
    state.setTheme('dark');
    localStorage.clear();
    window.dispatchEvent(new StorageEvent('storage', { key: null, storageArea: localStorage }));
    expect(state.theme()).toBeNull();
    TestBed.resetTestingModule();
    writtenElsewhere('nasLayout.theme', '"light"');
    expect(state.theme()).toBeNull();
  });

  it('a prefix keeps one application apart from another on the same origin: read, written and followed under it alone', () => {
    localStorage.setItem('nasLayout.theme', '"light"');
    localStorage.setItem('atlas:nasLayout.theme', '"dark"');
    const state = onLocalStorage([{ provide: NAS_STORAGE_PREFIX, useValue: 'atlas:' }]);
    expect(state.theme()).toBe('dark');
    state.setScheme('darker');
    expect([localStorage.getItem('atlas:nasLayout.scheme'), localStorage.getItem('nasLayout.scheme')]).toEqual(['"darker"', null]);
    writtenElsewhere('nasLayout.theme', '"nas-example"');
    expect(state.theme()).toBe('dark');
    writtenElsewhere('atlas:nasLayout.theme', '"nas-example"');
    expect(state.theme()).toBe('nas-example');
  });
});

describe('a theme that renders in some schemes only', () => {
  const DARK_ONLY: NasThemeDefinition = { ...NAS_EXAMPLE_THEME, id: 'nas-invented-night', name: 'Night', modes: ['dark', 'darker'] };
  const LIGHT_ONLY: NasThemeDefinition = { ...NAS_EXAMPLE_THEME, id: 'nas-invented-day', name: 'Day', modes: ['light'] };

  it('the page carries the scheme it does render, with no choice made, on a light system and on a server', () => {
    const { state } = start([provideThemes([DARK_ONLY])]);
    expect([state.scheme(), state.shownScheme(), html().getAttribute('data-scheme')]).toEqual([null, 'dark', 'dark']);
    TestBed.resetTestingModule();
    start([provideThemes([DARK_ONLY]), { provide: PLATFORM_ID, useValue: 'server' }]);
    expect(html().getAttribute('data-scheme')).toBe('dark');
  });

  it('a theme with Light alone stays Light under a chosen Dark', () => {
    const { state } = start([provideThemes([LIGHT_ONLY])], { 'nasLayout.scheme': '"dark"' });
    expect([state.shownScheme(), html().getAttribute('data-scheme')]).toEqual(['light', 'light']);
  });
});

describe('the theme on the page', () => {
  it('writes data-theme always, and data-scheme for a chosen scheme under an engine theme', () => {
    const { state, settle } = start([provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] })]);
    expect([html().getAttribute('data-theme'), html().hasAttribute('data-scheme')]).toEqual(['nas-example', false]);
    state.setScheme('dark');
    settle();
    expect(html().getAttribute('data-scheme')).toBe('dark');
  });

  it('under a plain theme writes no data-scheme, and a saved scheme returns with an engine theme (the pair disagrees)', () => {
    const { state, settle } = start([provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] })], { 'nasLayout.scheme': '"dark"' });
    expect(html().getAttribute('data-scheme')).toBe('dark');
    state.setTheme('dark');
    settle();
    expect([html().getAttribute('data-theme'), html().hasAttribute('data-scheme')]).toEqual(['dark', false]);
    expect(state.scheme(), 'the choice is kept').toBe('dark');
    state.setTheme('nas-example');
    settle();
    expect(html().getAttribute('data-scheme')).toBe('dark');
  });

  it('writes Darker as Dark on a theme with no Darker', () => {
    const { state, settle } = start([provideThemes([SOFT])], { 'nasLayout.scheme': '"darker"' });
    settle();
    expect([html().getAttribute('data-theme'), html().getAttribute('data-scheme'), state.shownScheme()]).toEqual([
      'nas-invented-soft',
      'dark',
      'dark',
    ]);
  });

  it("on a server writes the theme and never a scheme, so the page follows the visitor's system", () => {
    start([provideThemes([NAS_EXAMPLE_THEME]), { provide: PLATFORM_ID, useValue: 'server' }], { 'nasLayout.scheme': '"dark"' });
    expect([html().getAttribute('data-theme'), html().hasAttribute('data-scheme')]).toEqual(['nas-example', false]);
  });
});

@Component({
  imports: [NasThemeRegion],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<section nasThemeRegion="nas-example" scheme="dark" data-x="engine"></section>
    <section nasThemeRegion="dark" scheme="dark" data-x="plain"></section>
    <section nasThemeRegion="nas-invented-soft" scheme="darker" data-x="soft"></section>
    <section nasThemeRegion="nas-example" data-x="page"></section>`,
})
class Regions {}

describe('a region in a theme of its own', () => {
  it("writes its theme, and a scheme only under an engine theme; Darker on a soft theme is Dark; no scheme takes the page's", async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideThemes([NAS_EXAMPLE_THEME, SOFT])] });
    const fixture = TestBed.createComponent(Regions);
    fixture.detectChanges();
    await fixture.whenStable();
    const at = (x: string) => {
      const el = (fixture.nativeElement as HTMLElement).querySelector(`[data-x="${x}"]`)!;
      return [el.getAttribute('data-theme'), el.getAttribute('data-scheme')];
    };
    expect([at('engine'), at('plain'), at('soft'), at('page')]).toEqual([
      ['nas-example', 'dark'],
      ['dark', null],
      ['nas-invented-soft', 'dark'],
      ['nas-example', null],
    ]);
  });
});

@Component({
  imports: [NasThemeRegion],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<section nasThemeRegion="nas-example" data-x="engine"></section>
    <section nasThemeRegion="nas-invented-soft" data-x="soft"></section>
    <section nasThemeRegion="light" data-x="plain"></section>`,
})
class RegionsOnThePagesScheme {}

describe('a region with no scheme of its own', () => {
  it("takes the page's, and the scheme its theme renders where it lacks the page's (the pair disagrees)", () => {
    const { state } = start([provideThemes([NAS_EXAMPLE_THEME, SOFT])], { 'nasLayout.scheme': '"darker"' });
    const fixture = TestBed.createComponent(RegionsOnThePagesScheme);
    const schemes = () => {
      fixture.detectChanges();
      return ['engine', 'soft', 'plain'].map((x) =>
        (fixture.nativeElement as HTMLElement).querySelector(`[data-x="${x}"]`)!.getAttribute('data-scheme'),
      );
    };
    expect(schemes()).toEqual([null, 'dark', null]);
    state.setScheme('light');
    expect(schemes()).toEqual([null, null, null]);
  });
});

@Component({
  imports: [NasThemeMenu],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<nas-theme-menu
    ><ng-container ngProjectAs="[extra-rows]"><li data-host-row>A host's own row</li></ng-container></nas-theme-menu
  >`,
})
class MenuHost {}

/** A menu with a row of the page's own that asks for a dialog. */
@Component({
  imports: [NasDialog, NasThemeMenu],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<nas-theme-menu
      ><ng-container ngProjectAs="[extra-rows]"
        ><li><button type="button" data-ask (click)="dialog.show()">Colors</button></li></ng-container
      ></nas-theme-menu
    >
    <nas-dialog #dialog heading="Colors">The colors in use.</nas-dialog>`,
})
class AskingMenuHost {}

describe('NasThemeMenu', () => {
  /** Opens the menu. A key that is waiting already comes next, before the browser's `toggle` event. */
  const show = async (details: HTMLDetailsElement) => {
    details.open = true;
    await Promise.resolve();
  };
  async function render(seed: Record<string, string> = {}) {
    const { state } = start(
      [provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', { id: 'cupcake', name: 'Cupcake', tag: 'soft pastels' }] })],
      seed,
    );
    const fixture = TestBed.createComponent(MenuHost);
    const el = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await settle();
    return { el, state, settle };
  }

  it("matches its golden: the scheme row, the source line, the registered theme and two plain ones, and a host's row", async () => {
    const { el } = await render();
    expect(el.querySelectorAll('[data-part="theme-row"]').length, 'the subject is real').toBe(3);
    expectGolden(goldenPath('ui', 'theme-menu--rows.html'), serializeForGolden(el));
  });

  it('lists the registered themes with their four dots and the plain ones swatched from their own variables', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('[data-part="theme-row"]')];
    expect(rows.map((r) => r.getAttribute('data-theme-choice'))).toEqual(['nas-example', 'light', 'cupcake']);
    expect(rows[0]!.querySelectorAll('[data-part="swatch"] span[style]').length).toBe(4);
    expect(rows[2]!.querySelector('[data-part="swatch"]')!.getAttribute('data-theme')).toBe('cupcake');
    expect(el.querySelector('[data-host-row]')?.closest('[data-part="theme-menu"]'), "the host's row inside the menu").not.toBeNull();
  });

  it('switching to a plain theme writes its data-theme and rules the scheme row out, each choice with its reason', async () => {
    const { el, settle } = await render({ 'nasLayout.scheme': '"dark"' });
    (el.querySelector('[data-theme-choice="cupcake"]') as HTMLButtonElement).click();
    await settle();
    expect([html().getAttribute('data-theme'), html().hasAttribute('data-scheme')]).toEqual(['cupcake', false]);
    const light = el.querySelector('[data-scheme-choice="light"]') as HTMLButtonElement;
    expect(light.getAttribute('aria-disabled')).toBe('true');
    expect(light.getAttribute('aria-description')).toBe('Cupcake sets its own scheme');
    expect(el.querySelector('[data-part="scheme-source"]')).toBeNull();
    light.click();
    await settle();
    expect(el.querySelector('[data-part="choice-reason"]')?.textContent?.trim()).toBe('Cupcake sets its own scheme');
  });

  it('closes on Escape, focus back on its trigger, and on a press outside it', async () => {
    const { el } = await render();
    const details = el.querySelector('details') as HTMLDetailsElement;
    const summary = details.querySelector('summary') as HTMLElement;
    await show(details);
    (el.querySelector('[data-scheme-choice="dark"]') as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    expect([details.open, document.activeElement === summary]).toEqual([false, true]);
    await show(details);
    document.body.click();
    expect(details.open).toBe(false);
    await show(details);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(details.open, 'the focus on the page, as a press leaves it in Safari').toBe(false);
  });

  it('in a dialog: the Escape that closes it is used, so the dialog stays; the next one is the dialog’s', async () => {
    const { el } = await render();
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.append(el);
    dialog.showModal();
    const details = el.querySelector('details') as HTMLDetailsElement;
    await show(details);
    const escape = () => {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      details.querySelector('summary')!.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect([escape(), details.open], 'closed, and the key used').toEqual([true, false]);
    expect(escape()).toBe(false);
    dialog.remove();
  });

  it('a dialog a row of its own opens has the Escape and the press: the menu stays behind it', async () => {
    start([provideThemes([NAS_EXAMPLE_THEME], { plain: ['light'] })]);
    const fixture = TestBed.createComponent(AskingMenuHost);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const details = el.querySelector('details') as HTMLDetailsElement;
    const dialog = el.querySelector('dialog') as HTMLDialogElement;
    await show(details);
    el.querySelector<HTMLElement>('[data-ask]')!.click();
    expect([dialog.open, details.open]).toEqual([true, true]);
    const escape = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    dialog.querySelector('button')!.dispatchEvent(escape);
    expect([escape.defaultPrevented, details.open], 'the key is left to the browser, which closes the dialog').toEqual([false, true]);
    dialog.querySelector<HTMLElement>('[data-part="dialog-body"]')!.click();
    expect(details.open, 'a press in the dialog').toBe(true);
    dialog.close();
    document.body.click();
    expect(details.open, 'the dialog closed, a press outside the menu').toBe(false);
  });

  it('stays open while focus goes nowhere, as a press on one of its buttons leaves it in Safari, and closes as focus moves on', async () => {
    const { el } = await render();
    const details = el.querySelector('details') as HTMLDetailsElement;
    const summary = details.querySelector('summary') as HTMLElement;
    const row = el.querySelector('[data-theme-choice="light"]') as HTMLElement;
    const elsewhere = document.body.appendChild(document.createElement('button'));
    details.open = true;
    summary.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    expect(details.open).toBe(true);
    row.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: elsewhere }));
    expect(details.open).toBe(false);
    elsewhere.remove();
  });

  it('its test ids: the button, the menu, each scheme, the way back to the system and each theme; none without an id', async () => {
    const { el, settle } = await render({ 'nasLayout.scheme': '"dark"' });
    const ids = () => [...el.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid'));
    expect(ids()).toEqual([]);
    TestBed.resetTestingModule();
    start([provideThemes([NAS_EXAMPLE_THEME], { plain: ['light'] })], { 'nasLayout.scheme': '"dark"' });
    const fixture = TestBed.createComponent(NasThemeMenu);
    fixture.componentRef.setInput('testId', 'look');
    fixture.detectChanges();
    await settle();
    expect([...(fixture.nativeElement as HTMLElement).querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid'))).toEqual(
      [
        'look',
        'look-panel',
        'look-scheme-light',
        'look-scheme-dark',
        'look-scheme-darker',
        'look-system',
        'look-theme-nas-example',
        'look-theme-light',
      ],
    );
  });

  it('under an engine theme picks a scheme and offers the way back to the system', async () => {
    const { el, state, settle } = await render();
    (el.querySelector('[data-scheme-choice="dark"]') as HTMLButtonElement).click();
    await settle();
    expect([state.scheme(), html().getAttribute('data-scheme')]).toEqual(['dark', 'dark']);
    const back = el.querySelector('[data-part="scheme-source"] button') as HTMLButtonElement;
    expect(back.textContent?.trim()).toBe('Follow my system');
    back.click();
    await settle();
    expect([state.scheme(), html().hasAttribute('data-scheme')]).toEqual([null, false]);
  });
});

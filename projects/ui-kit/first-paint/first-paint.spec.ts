import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PLATFORM_ID, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NAS_EXAMPLE_THEME, themeModes, type NasThemeDefinition } from '@naswerks/ui-kit/engine';
import { NasThemeState, provideThemes } from '@naswerks/ui-kit/theme';
import { workspaceRoot } from '../test-support/dom-golden';

/*
 * The first-paint file: run before the application boots, it writes the saved theme and scheme on <html> from the keys the
 * theme's state keeps, and a scheme only under an engine theme. It is allowed by a strict content security policy by its hash,
 * which the Dark mode page states.
 */

const root = workspaceRoot();
const source = readFileSync(join(root, 'projects/ui-kit/first-paint/first-paint.js'));
const html = document.documentElement;

/**
 * Runs the file over what the browser has saved, each value as the theme's state writes it (JSON), from a bare <html>, its script
 * element carrying the attributes a page gives it.
 */
function paint(
  saved: Record<string, string>,
  start: Record<string, string> = {},
  attributes: Record<string, string> = {},
): { theme: string | null; scheme: string | null } {
  localStorage.clear();
  for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value);
  html.removeAttribute('data-theme');
  html.removeAttribute('data-scheme');
  for (const [name, value] of Object.entries(start)) html.setAttribute(name, value);
  const script = document.createElement('script');
  for (const [name, value] of Object.entries(attributes)) script.setAttribute(name, value);
  const running = vi.spyOn(document, 'currentScript', 'get').mockReturnValue(script);
  try {
    new Function(source.toString('utf8'))();
  } finally {
    running.mockRestore();
  }
  return { theme: html.getAttribute('data-theme'), scheme: html.getAttribute('data-scheme') };
}

afterEach(() => {
  localStorage.clear();
  html.removeAttribute('data-theme');
  html.removeAttribute('data-scheme');
});

describe('the first-paint file', () => {
  it('writes a saved engine theme and its saved scheme', () => {
    expect(paint({ 'nasLayout.theme': '"nas-example"', 'nasLayout.scheme': '"dark"' })).toEqual({ theme: 'nas-example', scheme: 'dark' });
  });

  it('writes no scheme under a saved plain theme, whose own color scheme holds (the pair with the case above disagrees)', () => {
    expect(paint({ 'nasLayout.theme': '"dark"', 'nasLayout.scheme': '"dark"' })).toEqual({ theme: 'dark', scheme: null });
  });

  it("with no theme saved, keeps the page's own theme and writes a saved scheme under it when it is an engine theme", () => {
    expect(paint({ 'nasLayout.scheme': '"darker"' }, { 'data-theme': 'nas-example' })).toEqual({ theme: 'nas-example', scheme: 'darker' });
    expect(paint({ 'nasLayout.scheme': '"darker"' }, { 'data-theme': 'light' })).toEqual({ theme: 'light', scheme: null });
  });

  it('writes nothing when nothing is saved, or when the scheme saved is not one of the three', () => {
    expect(paint({})).toEqual({ theme: null, scheme: null });
    expect(paint({ 'nasLayout.theme': '"nas-example"', 'nasLayout.scheme': '"purple"' })).toEqual({ theme: 'nas-example', scheme: null });
    expect(paint({ 'nasLayout.theme': 'null', 'nasLayout.scheme': 'null' })).toEqual({ theme: null, scheme: null });
  });

  it('a value that is not JSON, or storage that refuses to be read, is no choice and never an error', () => {
    expect(() => paint({ 'nasLayout.theme': 'nas-example' })).not.toThrow();
    expect(html.hasAttribute('data-theme')).toBe(false);
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage refused');
    });
    try {
      expect(() => paint({})).not.toThrow();
    } finally {
      read.mockRestore();
    }
  });

  it('one unreadable value never costs the other: a scheme holds under a garbled theme, and a theme beside a garbled scheme', () => {
    expect(paint({ 'nasLayout.theme': 'nas-example', 'nasLayout.scheme': '"dark"' }, { 'data-theme': 'nas-example' })).toEqual({
      theme: 'nas-example',
      scheme: 'dark',
    });
    expect(paint({ 'nasLayout.theme': '"nas-example"', 'nasLayout.scheme': 'dark' })).toEqual({ theme: 'nas-example', scheme: null });
  });

  it("with data-themes, a saved theme the list does not name is no choice, and the page's own stays (the pair disagrees)", () => {
    const themes = { 'data-themes': 'nas-example light' };
    expect(paint({ 'nasLayout.theme': '"light"' }, { 'data-theme': 'nas-example' }, themes).theme).toBe('light');
    expect(paint({ 'nasLayout.theme': '"nas-retired"', 'nasLayout.scheme': '"dark"' }, { 'data-theme': 'nas-example' }, themes)).toEqual({
      theme: 'nas-example',
      scheme: 'dark',
    });
  });

  it("with data-prefix, it reads the application's own keys and no other's", () => {
    const saved = { 'nasLayout.theme': '"light"', 'atlas:nasLayout.theme': '"nas-example"', 'atlas:nasLayout.scheme': '"dark"' };
    expect(paint(saved, {}, { 'data-prefix': 'atlas:' })).toEqual({ theme: 'nas-example', scheme: 'dark' });
    expect(paint(saved)).toEqual({ theme: 'light', scheme: null });
  });

  it('writes what the theme state writes a moment later, for every theme, every saved choice and the page a server sends', () => {
    const themes: NasThemeDefinition[] = [
      NAS_EXAMPLE_THEME,
      { ...NAS_EXAMPLE_THEME, id: 'nas-invented-night', modes: ['dark'] },
      { ...NAS_EXAMPLE_THEME, id: 'nas-invented-deep', modes: ['dark', 'darker'] },
      { ...NAS_EXAMPLE_THEME, id: 'nas-invented-day', modes: ['light'] },
      { ...NAS_EXAMPLE_THEME, id: 'nas-invented-soft', soft: true },
    ];
    const named = [...themes.map((t) => (themeModes(t).length < 3 ? `${t.id}:${themeModes(t).join(',')}` : t.id)), 'light'].join(' ');
    /** What the state writes on the page, on a server or in the browser. */
    const state = (defaultTheme: string, platform: string) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideZonelessChangeDetection(),
          provideThemes(themes, { plain: ['light'], defaultTheme }),
          { provide: PLATFORM_ID, useValue: platform },
        ],
      });
      TestBed.inject(NasThemeState);
      TestBed.tick();
      return { theme: html.getAttribute('data-theme'), scheme: html.getAttribute('data-scheme') };
    };
    const ids = [...themes.map((t) => t.id), 'light'];
    const wrong: string[] = [];
    let compared = 0;
    for (const page of ids) {
      localStorage.clear();
      const sent = state(page, 'server');
      const start = { 'data-theme': sent.theme!, ...(sent.scheme ? { 'data-scheme': sent.scheme } : {}) };
      for (const theme of [null, ...ids]) {
        for (const scheme of [null, 'light', 'dark', 'darker']) {
          const painted = paint({ 'nasLayout.theme': JSON.stringify(theme), 'nasLayout.scheme': JSON.stringify(scheme) }, start, {
            'data-themes': named,
          });
          const settled = state(page, 'browser');
          compared++;
          if (JSON.stringify(painted) !== JSON.stringify(settled))
            wrong.push(`${page}, saved ${theme} and ${scheme}: ${JSON.stringify(painted)}, then ${JSON.stringify(settled)}`);
        }
      }
    }
    expect(compared).toBe(6 * 7 * 4);
    expect(wrong).toEqual([]);
  });

  it("with no list, a scheme the page came with is its theme's own: a saved Light never paints over it (the pair disagrees)", () => {
    const night = { 'data-theme': 'nas-night', 'data-scheme': 'dark' };
    expect(paint({ 'nasLayout.scheme': '"light"' }, night)).toEqual({ theme: 'nas-night', scheme: 'dark' });
    expect(paint({}, night)).toEqual({ theme: 'nas-night', scheme: 'dark' });
    expect(paint({ 'nasLayout.theme': '"nas-example"', 'nasLayout.scheme': '"light"' }, night)).toEqual({
      theme: 'nas-example',
      scheme: 'light',
    });
    expect(paint({ 'nasLayout.theme': '"nas-example"' }, night), "another theme's scheme never stays").toEqual({
      theme: 'nas-example',
      scheme: null,
    });
  });

  it('its SHA-256 is the hash the Dark mode page states, for a content security policy', () => {
    const hash = `sha256-${createHash('sha256').update(source).digest('base64')}`;
    expect(readFileSync(join(root, 'docs/guide/customize/dark-mode.md'), 'utf8')).toContain(`'${hash}'`);
  });
});

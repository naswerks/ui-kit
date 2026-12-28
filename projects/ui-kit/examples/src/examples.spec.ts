import { DATE_PIPE_DEFAULT_OPTIONS } from '@angular/common';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NAS_EXAMPLE_THEME } from '@naswerks/ui-kit/engine';
import { provideThemes } from '@naswerks/ui-kit/theme';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expectGolden, goldenPath, serializeExample, workspaceRoot } from '../../test-support/dom-golden';
import { NAS_EXAMPLES } from './examples';

/** Every class token in a rendered example's markup. An ampersand in a class is written `&amp;` in markup, and is read back as itself. */
function classesIn(markup: string): string[] {
  return [...markup.matchAll(/\sclass="([^"]*)"/g)].flatMap((m) => m[1]!.replace(/&amp;/g, '&').split(/\s+/)).filter(Boolean);
}

const registered = () => {
  const styles = join(workspaceRoot(), 'projects/ui-kit/styles');
  const read = (name: string) =>
    existsSync(join(styles, name)) ? readFileSync(join(styles, name), 'utf8').split(/\r?\n/).filter(Boolean) : [];
  return new Set([...read('classes.txt'), ...read('examples-classes.txt')]);
};

describe('the examples', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([]),
        provideThemes([NAS_EXAMPLE_THEME], { plain: ['light', 'dark'] }),
        { provide: DATE_PIPE_DEFAULT_OPTIONS, useValue: { timezone: 'UTC' } },
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('every part has examples; every example id is unique, named for its part, and carries its generated source', () => {
    const ids = NAS_EXAMPLES.flatMap((entry) => entry.examples.map((example) => example.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const entry of NAS_EXAMPLES) {
      expect(entry.examples.length, entry.id).toBeGreaterThan(0);
      for (const example of entry.examples) {
        expect(example.id, example.id).toBe(`${entry.id}-${example.name}`);
        expect(example.source, example.id).toContain('@Component');
        expect(!!example.inputs !== !!example.component, `${example.id}: inputs or its own component, one of the two`).toBe(true);
      }
    }
  });

  it('a description and a caption are plain words, since a page shows them as they are written', () => {
    const words = NAS_EXAMPLES.flatMap((entry) => [entry.description, ...entry.examples.map((example) => example.caption ?? '')]);
    expect(words.filter((text) => /`|\*\*|\]\(/.test(text))).toEqual([]);
  });

  it('example data holds no email address, GUID, localhost or host with a port', () => {
    const text = JSON.stringify(NAS_EXAMPLES.map((entry) => entry.examples.map((example) => [example.inputs, example.source])));
    expect(text).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
    expect(text).not.toMatch(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i);
    expect(text).not.toMatch(/localhost|127\.0\.0\.1|[a-z]\.[a-z]{2,}:\d{2,5}/i);
  });

  for (const entry of NAS_EXAMPLES) {
    for (const example of entry.examples) {
      it(`${example.id} renders as its golden, every class it uses registered`, async () => {
        const fixture = TestBed.createComponent(example.component ?? entry.component);
        for (const [name, value] of Object.entries(example.inputs ?? {})) fixture.componentRef.setInput(name, value);
        fixture.detectChanges();
        await fixture.whenStable();
        const markup = serializeExample(fixture.nativeElement as HTMLElement, example.id);
        expectGolden(goldenPath('examples', `${example.id}.html`), markup);
        const known = registered();
        // The CDK's drag and drop writes its own classes at run time (`cdk-drop-list`, `cdk-drag`, `cdk-drag-handle`): no stylesheet
        // build generates them, so a host's build owes them nothing. The prefix is the CDK's alone; no kit template or class string
        // writes a `cdk-` class of its own, so the skip covers the CDK's and nothing of the kit's.
        const missing = classesIn(markup).filter((cls) => !known.has(cls) && !cls.startsWith('cdk-'));
        expect(missing, `${example.id}: classes in neither classes.txt nor examples-classes.txt`).toEqual([]);
      });
    }
  }
});

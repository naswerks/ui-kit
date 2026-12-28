import { provideZonelessChangeDetection, type Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  NasAlertBanner,
  NasCopyButton,
  NasDetailList,
  NasTabs,
  NasEditableTitle,
  NasEmptyState,
  NasIdentityBand,
  NasLoadingSpinner,
  NasModalBand,
  NasPageHeader,
  NasPagination,
  NasRecordView,
  NasTooltipButton,
  NasValue,
  provideUiKit,
} from '@naswerks/ui-kit';
import type { NasOption } from '@naswerks/ui-kit/forms/common';
import { NasSelect } from '@naswerks/ui-kit/forms/select';
import { NasCombobox } from '@naswerks/ui-kit/forms/combobox';
import { NasMultiSelect } from '@naswerks/ui-kit/forms/multi-select';
import { NasMenu } from '@naswerks/ui-kit/forms/menu';
import { NasConfigField } from '@naswerks/ui-kit/forms/config-field';
import { NAS_KEY, openSelect, pressKey } from '@naswerks/ui-kit/testing';

/*
 * Every part's test hooks: its test id on exactly one element inside it (never its host), under the attribute the host names;
 * its pieces' ids derived from its own, a repeated piece's from the data's key; every interactive piece with a role and a
 * name; a loading part busy; a "nothing found" line that is no option; a closed panel gone at once.
 */

const OPTIONS: NasOption<string>[] = [
  { value: 'alpha', label: 'Alpha' },
  { value: 'beta', label: 'Beta' },
];

interface Part {
  readonly name: string;
  readonly type: Type<unknown>;
  readonly inputs: Record<string, unknown>;
  /** The id a part writes for itself, when it is not the part's own (a band writes its dialog's pieces, never its dialog). */
  readonly own?: string;
}

const PARTS: Part[] = [
  { name: 'alert banner', type: NasAlertBanner, inputs: { message: 'The list could not load.', retryable: true } },
  { name: 'copy button', type: NasCopyButton, inputs: { text: 'ord-4127' } },
  { name: 'detail list', type: NasDetailList, inputs: { items: [{ label: 'Owner', value: 'Avery Lane' }] } },
  {
    name: 'detail tabs',
    type: NasTabs,
    inputs: {
      tabs: [
        { id: 'overview', label: 'Overview' },
        { id: 'history', label: 'History' },
      ],
      label: 'Sections',
    },
  },
  { name: 'editable title', type: NasEditableTitle, inputs: { value: 'Quarterly report' } },
  { name: 'empty state', type: NasEmptyState, inputs: { heading: 'No orders yet', actionLabel: 'Add an order' } },
  { name: 'identity band', type: NasIdentityBand, inputs: {} },
  { name: 'loading spinner', type: NasLoadingSpinner, inputs: { loading: true } },
  { name: 'modal band', type: NasModalBand, inputs: { heading: 'Order' }, own: 't-title' },
  { name: 'page header', type: NasPageHeader, inputs: { heading: 'Orders' } },
  { name: 'pagination', type: NasPagination, inputs: { currentPage: 2, totalPages: 5 } },
  { name: 'record view', type: NasRecordView, inputs: { heading: 'Avery Lane' } },
  { name: 'tooltip button', type: NasTooltipButton, inputs: { text: 'What this means', label: 'More about it' } },
  { name: 'value', type: NasValue, inputs: { value: 'Avery Lane' } },
  { name: 'select', type: NasSelect, inputs: { options: OPTIONS, label: 'Pick' } },
  { name: 'multi-select', type: NasMultiSelect, inputs: { options: OPTIONS, label: 'Pick' } },
  { name: 'combobox', type: NasCombobox, inputs: { options: OPTIONS, label: 'Pick' } },
  { name: 'menu', type: NasMenu, inputs: { label: 'Actions', items: [{ id: 'rename', label: 'Rename' }] } },
  {
    name: 'config field',
    type: NasConfigField,
    inputs: { field: { name: 'mode', label: 'Mode', kind: 'choice', value: null, choices: ['fast', 'slow'] } },
  },
];

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((done) => setTimeout(done, 0));
  fixture.detectChanges();
  await fixture.whenStable();
}

async function render(part: Part, testId = 't') {
  const fixture = TestBed.createComponent(part.type);
  for (const [name, value] of Object.entries({ ...part.inputs, testId })) fixture.componentRef.setInput(name, value);
  await settle(fixture);
  return { fixture, host: fixture.nativeElement as HTMLElement };
}

/** A piece's accessible name, as far as markup alone says it: its labels, its own text, its title. */
function nameOf(element: Element): string {
  const by = element.getAttribute('aria-labelledby');
  if (by)
    return by
      .split(/\s+/)
      .map((id) => element.ownerDocument.getElementById(id)?.textContent?.trim() ?? '')
      .join(' ')
      .trim();
  const label =
    element.getAttribute('aria-label') ??
    (element as HTMLInputElement).labels?.[0]?.textContent ??
    element.textContent ??
    element.getAttribute('title');
  return (label ?? '').trim();
}

const INTERACTIVE =
  'button, a[href], input, select, textarea, summary, [role="button"], [role="combobox"], [role="tab"], [role="link"], [tabindex="0"]';

describe('every part writes its test hooks where a test finds them', () => {
  for (const part of PARTS) {
    describe(part.name, () => {
      beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

      it('its test id sits on exactly one element inside it, never on its host', async () => {
        const { host } = await render(part);
        const id = part.own ?? 't';
        expect(host.querySelectorAll(`[data-testid="${id}"]`).length).toBe(1);
        expect(host.hasAttribute('data-testid')).toBe(false);
      });

      it('no id, no attribute: a part given none writes none', async () => {
        const { host } = await render(part, null as unknown as string);
        expect(host.querySelectorAll('[data-testid]').length).toBe(0);
      });

      it('every interactive piece has a name', async () => {
        const { host } = await render(part);
        for (const piece of host.querySelectorAll(INTERACTIVE)) {
          if (piece.closest('[hidden], [inert]') || (piece as HTMLElement).tabIndex < 0) continue;
          expect(nameOf(piece), piece.outerHTML.slice(0, 120)).not.toBe('');
        }
      });
    });

    describe(`${part.name}, under a host's own attribute`, () => {
      beforeEach(() =>
        TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection(), provideUiKit({ testIdAttribute: 'data-qa' })] }),
      );

      it('writes the id under the attribute the host names, and no other', async () => {
        const { host } = await render(part);
        expect(host.querySelectorAll(`[data-qa="${part.own ?? 't'}"]`).length).toBe(1);
        expect(host.querySelectorAll('[data-testid]').length).toBe(0);
      });
    });
  }
});

describe("a picker's pieces carry ids derived from its own", () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  it("the panel is {id}-panel and each option {id}-option-{key}, an object's key as the key function gives it, a space as _", async () => {
    interface Person {
      readonly id: string;
      readonly name: string;
    }
    const fixture = TestBed.createComponent(NasSelect<Person>);
    fixture.componentRef.setInput('options', [
      { value: { id: 'a 1', name: 'Avery' }, label: 'Avery' },
      { value: { id: 'b2', name: 'Blake' }, label: 'Blake' },
    ] satisfies NasOption<Person>[]);
    fixture.componentRef.setInput('key', (p: Person) => p.id);
    fixture.componentRef.setInput('label', 'Person');
    fixture.componentRef.setInput('testId', 'who');
    await settle(fixture);
    openSelect(fixture.nativeElement as HTMLElement);
    await settle(fixture);
    const scope = fixture.nativeElement as HTMLElement;
    expect(scope.querySelectorAll('[data-testid="who-panel"]').length).toBe(1);
    expect([...scope.querySelectorAll('[data-testid^="who-option-"]')].map((o) => o.getAttribute('data-testid'))).toEqual([
      'who-option-a_1',
      'who-option-b2',
    ]);
    expect(scope.querySelector('[data-testid="who-option-a_1"]')?.getAttribute('role')).toBe('option');
  });

  it("a list's nothing-found line is no option", async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    fixture.componentRef.setInput('options', []);
    fixture.componentRef.setInput('label', 'Pick');
    await settle(fixture);
    openSelect(fixture.nativeElement as HTMLElement);
    await settle(fixture);
    const scope = fixture.nativeElement as HTMLElement;
    expect(scope.textContent).toContain('No options');
    expect(scope.querySelectorAll('[role="option"]').length).toBe(0);
  });

  it('a closed panel leaves the page in the same turn', async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('label', 'Pick');
    fixture.componentRef.setInput('testId', 'p');
    await settle(fixture);
    const scope = fixture.nativeElement as HTMLElement;
    openSelect(scope);
    await settle(fixture);
    expect(scope.querySelector('[data-testid="p-panel"]')).not.toBeNull();
    pressKey(scope.querySelector('[role="combobox"]')!, 'Escape', NAS_KEY.escape);
    fixture.detectChanges();
    expect(scope.querySelector('[data-testid="p-panel"]')).toBeNull();
  });
});

describe('a loading part says so', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] }));

  it('the spinner is busy, its drawing hidden, and a status beside it says so in words', async () => {
    const { host } = await render(PARTS.find((p) => p.name === 'loading spinner')!);
    const box = host.querySelector('[data-testid="t"]')!;
    expect(box.getAttribute('aria-busy')).toBe('true');
    expect(box.querySelector('.loading')?.getAttribute('aria-hidden')).toBe('true');
    await vi.waitFor(() => expect(host.querySelector('[role="status"]')?.textContent).toBe('Loading'));
  });

  it('a picker waiting on its form is busy', async () => {
    const fixture = TestBed.createComponent(NasSelect<string>);
    fixture.componentRef.setInput('options', OPTIONS);
    fixture.componentRef.setInput('label', 'Pick');
    fixture.componentRef.setInput('pending', true);
    await settle(fixture);
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="combobox"]')?.getAttribute('aria-busy')).toBe('true');
  });
});

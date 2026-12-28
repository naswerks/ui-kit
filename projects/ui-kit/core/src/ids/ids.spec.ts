import {
  APP_ID,
  Component,
  Directive,
  EnvironmentInjector,
  PLATFORM_ID,
  TransferState,
  createComponent,
  inject,
  type Type,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasIds } from './ids';

/** Two parts on one element, as a button with a tooltip and a popover is, each with an id of its own. */
@Directive({ selector: '[appTip]' })
class Tip {
  readonly id = inject(NasIds).next('app-tip');
}
@Component({ selector: 'app-part', template: ``, hostDirectives: [Tip] })
class Part {
  readonly id = inject(NasIds).next('app-part');
  readonly tip = inject(Tip).id;
}

/** What an application makes, in order, each part on the element given or on a new one. */
function make(elements: (HTMLElement | null)[], type: Type<Part> = Part) {
  const environmentInjector = TestBed.inject(EnvironmentInjector);
  return elements.map((hostElement) => {
    const made = createComponent(type, { environmentInjector, hostElement: hostElement ?? document.createElement('app-part') });
    return { ...made.instance, element: made.location.nativeElement as HTMLElement };
  });
}

/** The page a server sends: its parts' elements, and its state in a script as Angular writes it. */
function serve(count: number): { elements: HTMLElement[]; ids: string[] } {
  TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
  const parts = make(Array.from({ length: count }, () => null));
  const state = document.createElement('script');
  state.id = `${TestBed.inject(APP_ID)}-state`;
  state.dataset['served'] = '';
  state.type = 'application/json';
  state.textContent = TestBed.inject(TransferState).toJson();
  document.body.append(state);
  TestBed.resetTestingModule();
  return { elements: parts.map((part) => part.element.cloneNode(true) as HTMLElement), ids: parts.map((part) => part.id) };
}

describe('NasIds', () => {
  afterEach(() => document.querySelector('script[data-served]')?.remove());

  it('counts from one, and writes nothing on an element where no server drew the page', () => {
    const [one, two] = make([null, null]);
    expect([one!.tip, one!.id, two!.tip, two!.id]).toEqual(['app-tip-1', 'app-part-2', 'app-tip-3', 'app-part-4']);
    expect(one!.element.hasAttribute('data-nas-ids')).toBe(false);
  });

  it('a part keeps the id its element came with from the server, whatever the browser drew before it, and none is given twice', () => {
    const { elements, ids } = serve(3);
    expect(elements[0]!.getAttribute('data-nas-ids'), 'the server marks each part').toBe('app-tip-1 app-part-2');
    // The browser draws two parts the server did not, then the server's.
    const [first, second, ...served] = make([null, null, ...elements]);
    expect(served.map((part) => part.id)).toEqual(ids);
    expect(served.map((part) => part.tip)).toEqual(['app-tip-1', 'app-tip-3', 'app-tip-5']);
    const every = [first!, second!, ...served].flatMap((part) => [part.id, part.tip]);
    expect(new Set(every).size).toBe(10);
    expect(
      elements.map((element) => element.hasAttribute('data-nas-ids')),
      'the marks are taken off',
    ).toEqual([false, false, false]);
  });

  it('an id asked for outside a part is the next one, on a page from a server too', () => {
    serve(1);
    expect(TestBed.inject(NasIds).next('app-late')).toBe('app-late-3');
  });
});

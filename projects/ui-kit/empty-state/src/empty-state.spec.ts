import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NasEmptyState } from './empty-state';

/**
 * Exemplar dumb-component test: zoneless TestBed, signal inputs via setInput,
 * outputs asserted by subscription. No store, no mocks.
 */
describe('NasEmptyState', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
  });

  function create(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(NasEmptyState);
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    fixture.detectChanges();
    return fixture;
  }

  it('renders the title and description', () => {
    const fixture = create({ heading: 'No invoices yet', description: 'Create one to get started' });

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('No invoices yet');
    expect(text).toContain('Create one to get started');
  });

  it('hides the action button when no label is provided', () => {
    const fixture = create({ heading: 'Empty' });

    expect((fixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();
  });

  it('emits the action output when the button is clicked', () => {
    const fixture = create({ heading: 'Empty', actionLabel: 'Create Invoice' });
    const emitted = vi.fn();
    fixture.componentInstance.action.subscribe(emitted);

    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.textContent).toContain('Create Invoice');
    button.click();

    expect(emitted).toHaveBeenCalledTimes(1);
  });

  it('its button is a type="button": inside a form it submits nothing', () => {
    const fixture = create({ heading: 'Empty', actionLabel: 'Create Invoice' });
    expect((fixture.nativeElement as HTMLElement).querySelector('button')?.getAttribute('type')).toBe('button');
  });

  it('framed by default, its own card; unframed inside a card, the padding and the centring without a second frame', () => {
    const framed = create({ heading: 'Empty' });
    expect((framed.nativeElement as HTMLElement).firstElementChild?.className).toBe('card card-border bg-base-100 p-8 text-center');
    const bare = create({ heading: 'Empty', framed: false });
    expect((bare.nativeElement as HTMLElement).firstElementChild?.className).toBe('p-8 text-center');
  });

  it('the title is an h3 unless the page gives another level, one heading at whichever', () => {
    const fixture = create({ heading: 'No invoices yet' });
    const el = fixture.nativeElement as HTMLElement;
    expect([el.querySelector('h3')?.textContent?.trim(), el.querySelector('h3')?.className]).toEqual([
      'No invoices yet',
      'text-xl font-semibold',
    ]);
    fixture.componentRef.setInput('level', 2);
    fixture.detectChanges();
    expect(el.querySelector('h3')).toBeNull();
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('No invoices yet');
    expect(el.querySelectorAll('h1, h2, h3, h4, h5, h6').length).toBe(1);
  });
});

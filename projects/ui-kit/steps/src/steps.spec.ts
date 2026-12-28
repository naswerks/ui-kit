import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasSteps, type NasStep } from './steps';

const STEPS: NasStep[] = [
  { id: 'details', label: 'Details', state: 'done' },
  { id: 'people', label: 'People who approve the request before it is sent on', state: 'current' },
  { id: 'budget', label: 'Budget', state: 'blocked', reason: 'Waiting on finance' },
  { id: 'legal', label: 'Legal', state: 'failed', reason: 'Refused: no contract' },
  { id: 'send', label: 'Send', state: 'upcoming' },
];

async function render(inputs: Record<string, unknown> = {}): Promise<ComponentFixture<NasSteps>> {
  const fixture = TestBed.createComponent(NasSteps);
  fixture.componentRef.setInput('steps', STEPS);
  fixture.componentRef.setInput('label', 'Request');
  fixture.componentRef.setInput('testId', 'request');
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('nas-steps', () => {
  it('an ordered list named for what it steps through; the current step is aria-current, each state said in words', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    const list = el.querySelector('ol')!;
    expect(list.getAttribute('aria-label')).toBe('Request');
    const steps = [...el.querySelectorAll<HTMLElement>('li[data-part="step"]')];
    expect(steps.map((s) => s.getAttribute('data-state'))).toEqual(['done', 'current', 'blocked', 'failed', 'upcoming']);
    expect(steps.map((s) => s.getAttribute('aria-current'))).toEqual([null, 'step', null, null, null]);
    expect(steps.map((s) => s.querySelector('.sr-only')?.textContent?.trim())).toEqual([
      ', done',
      ', current step',
      ', blocked',
      ', failed',
      ', upcoming',
    ]);
  });

  it('a blocked or failed step shows its reason on the step, in its state color', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    const reasons = [...el.querySelectorAll<HTMLElement>('[data-part="step-reason"]')];
    expect(reasons.map((r) => r.textContent?.trim())).toEqual(['Waiting on finance', 'Refused: no contract']);
    expect(reasons[0]!.classList.contains('nas-text-warning')).toBe(true);
    expect(reasons[1]!.classList.contains('nas-text-error')).toBe(true);
  });

  it('steps are never pressable: no button, no link, no tab stop; a long label wraps', async () => {
    const el = (await render()).nativeElement as HTMLElement;
    expect(el.querySelectorAll('button, a, [tabindex]').length).toBe(0);
    const label = el.querySelector('[data-step="people"] [data-part="step-label"]')!;
    expect(label.classList.contains('whitespace-normal')).toBe(true);
  });

  it('across by default; when responsive, down the page below md and across from there, by classes alone', async () => {
    const classes = async (inputs: Record<string, unknown>) => {
      const el = (await render(inputs)).nativeElement as HTMLElement;
      const of = (part: string) => [...el.querySelector(`[data-part="${part}"]`)!.classList].sort();
      return {
        list: of('steps').filter((name) => name.includes('steps-')),
        label: of('step-label').filter((name) => name.includes('text-')),
      };
    };
    expect(await classes({})).toEqual({ list: ['steps-horizontal'], label: [] });
    expect(await classes({ orientation: 'responsive' })).toEqual({
      list: ['max-md:steps-vertical', 'steps-horizontal'],
      label: ['max-md:text-start'],
    });
    expect(await classes({ orientation: 'vertical' })).toEqual({ list: ['steps-vertical'], label: ['text-start'] });
  });

  it('down the page when vertical; each step its test id', async () => {
    const el = (await render({ orientation: 'vertical' })).nativeElement as HTMLElement;
    expect(el.querySelector('ol')!.classList.contains('steps-vertical')).toBe(true);
    expect(el.querySelector('[data-testid="request-step-legal"]')).not.toBeNull();
  });
});

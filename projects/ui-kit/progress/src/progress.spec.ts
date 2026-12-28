import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasProgress } from './progress';

async function render(inputs: Record<string, unknown>): Promise<ComponentFixture<NasProgress>> {
  const fixture = TestBed.createComponent(NasProgress);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('nas-progress', () => {
  it("the browser's own progress bar, named, its value out of max, within its bounds", async () => {
    const fixture = await render({ label: 'Uploading the import', value: 42, testId: 'upload' });
    const bar = (fixture.nativeElement as HTMLElement).querySelector('progress')!;
    expect(bar.getAttribute('aria-label')).toBe('Uploading the import');
    expect([bar.getAttribute('value'), bar.max]).toEqual(['42', 100]);
    expect(bar.getAttribute('data-testid')).toBe('upload');
    fixture.componentRef.setInput('value', 140);
    fixture.detectChanges();
    expect(bar.getAttribute('value'), 'never past max').toBe('100');
  });

  it('with no value, an indeterminate bar: no value attribute at all', async () => {
    const bar = ((await render({ label: 'Waiting' })).nativeElement as HTMLElement).querySelector('progress')!;
    expect(bar.hasAttribute('value')).toBe(false);
  });

  it('its kind is a whole class', async () => {
    const bar = ((await render({ label: 'Disk', value: 90, kind: 'warning' })).nativeElement as HTMLElement).querySelector('progress')!;
    expect(bar.classList.contains('progress-warning')).toBe(true);
  });
});

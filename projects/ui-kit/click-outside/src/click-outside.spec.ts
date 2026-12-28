import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NasClickOutside } from './click-outside';

@Component({
  imports: [NasClickOutside],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `<div nasClickOutside (clickOutside)="outside = outside + 1"><button type="button" data-in>In</button></div>
    <button type="button" data-out>Out</button>`,
})
class Host {
  outside = 0;
}

async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('[nasClickOutside]', () => {
  it('tells a click outside the element, never one inside it', async () => {
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLElement>('[data-in]')!.click();
    expect(fixture.componentInstance.outside).toBe(0);
    el.querySelector<HTMLElement>('[data-out]')!.click();
    expect(fixture.componentInstance.outside).toBe(1);
    fixture.destroy();
    document.body.click();
    expect(fixture.componentInstance.outside, 'let go with the view').toBe(1);
    el.remove();
  });
});

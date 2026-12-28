import { ChangeDetectionStrategy, Component, model, signal, viewChild, viewChildren, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, NgModel, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, form, required, submit, type FormValueControl } from '@angular/forms/signals';
import type { NasFieldFrame } from '@naswerks/ui-kit/core';
import { NasControlState } from './control-state';

/** The least a value control is: a text box over the shared state, its error look on `errorShown`. */
@Component({
  selector: 'spec-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<input
    [value]="value() ?? ''"
    [attr.aria-invalid]="errorShown() || null"
    (focus)="noteEntered()"
    (blur)="noteLeft()"
    (input)="type($event)"
  />`,
  providers: [{ provide: NasControlState, useExisting: SpecBox }],
})
class SpecBox extends NasControlState implements FormValueControl<string | null> {
  readonly value = model<string | null>(null);
  focus(): void {
    /* The spec focuses the box itself. */
  }
  protected type(event: Event): void {
    this.value.set((event.target as HTMLInputElement).value);
    this.noteChange(false);
  }
}

/** One required control with no value, bound each way a form binds one. */
@Component({
  imports: [SpecBox, FormField, ReactiveFormsModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <spec-box data-binding="formField" [formField]="f.v" />
    <spec-box data-binding="formControl" [formControl]="reactive" />
    <spec-box data-binding="ngModel" name="v" required [(ngModel)]="plain" />
    <spec-box data-binding="value" required [(value)]="bound" [invalid]="!bound()" />
  `,
})
class Bound {
  readonly model = signal<{ v: string }>({ v: '' });
  readonly f = form(this.model, (p) => required(p.v));
  readonly reactive = new FormControl<string | null>(null, Validators.required);
  readonly plain = signal<string | null>(null);
  readonly bound = signal<string | null>(null);
  readonly ngModel = viewChild.required(NgModel);
  readonly controls = viewChildren(NasControlState);
}

async function settle(fixture: ComponentFixture<unknown>) {
  for (let i = 0; i < 2; i++) {
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done, 0));
  }
}

const BINDINGS = ['formField', 'formControl', 'ngModel', 'value'];

describe('the state every value control shares: when its error shows', () => {
  async function render() {
    const fixture = TestBed.createComponent(Bound);
    document.body.appendChild(fixture.nativeElement);
    await settle(fixture);
    const box = (binding: string) =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`[data-binding="${binding}"] input`)!;
    const said = () => BINDINGS.filter((binding) => box(binding).getAttribute('aria-invalid') === 'true');
    const leaveAll = async () => {
      for (const binding of BINDINGS) {
        box(binding).focus();
        box(binding).blur();
      }
      await settle(fixture);
    };
    return { fixture, host: fixture.componentInstance, box, said, leaveAll, done: () => fixture.nativeElement.remove() };
  }

  it('a required control nobody has been in is invalid and does not say so', async () => {
    const { host, said, done } = await render();
    expect(host.controls().map((control) => control.invalid())).toEqual([true, true, true, true]);
    expect(said()).toEqual([]);
    done();
  });

  it('left with no value, it says so, whichever way it is bound', async () => {
    const { said, leaveAll, done } = await render();
    await leaveAll();
    expect(said()).toEqual(BINDINGS);
    done();
  });

  it("a form's reset is the control's: its error is not shown again until a person has been there", async () => {
    const { fixture, host, box, said, leaveAll, done } = await render();
    for (const binding of BINDINGS) {
      box(binding).value = 'x';
      box(binding).dispatchEvent(new Event('input'));
    }
    await leaveAll();
    host.f().reset({ v: '' });
    host.reactive.reset();
    host.ngModel().reset();
    host.controls()[3]!.reset();
    host.bound.set(null);
    await settle(fixture);
    expect(
      host.controls().map((control) => control.invalid()),
      'empty again, so invalid again',
    ).toEqual([true, true, true, true]);
    expect(said()).toEqual([]);
    for (const control of host.controls()) expect([control.fieldStatus().touched, control.fieldStatus().dirty]).toEqual([false, false]);
    done();
  });

  it('a reset in the same turn as the change counts too', async () => {
    const { fixture, host, box, done } = await render();
    box('formControl').value = 'x';
    box('formControl').dispatchEvent(new Event('input'));
    host.reactive.reset();
    await settle(fixture);
    expect(host.controls()[1]!.fieldStatus().dirty).toBe(false);
    done();
  });

  it("a signal form's submit shows every field's error, with no frame around it", async () => {
    const { fixture, host, said, done } = await render();
    await submit(host.f, { action: async () => undefined });
    await settle(fixture);
    expect(said()).toEqual(['formField']);
    done();
  });

  it('a control a frame reads follows the error it shows; let go, it decides by itself again', async () => {
    const { fixture, host, said, leaveAll, done } = await render();
    const control = host.controls()[3]!;
    const frame = (shown: boolean): NasFieldFrame & { errorShown: WritableSignal<boolean> } => ({ errorShown: signal(shown) });
    const [one, other] = [frame(true), frame(false)];
    const letGo = control.fieldFrames.add(one);
    await settle(fixture);
    expect(said(), 'shown, though nobody has been there').toEqual(['value']);
    one.errorShown.set(false);
    await leaveAll();
    expect(said(), 'not shown, though a person has').toEqual(['formField', 'formControl', 'ngModel']);
    const letGoToo = control.fieldFrames.add(other);
    other.errorShown.set(true);
    await settle(fixture);
    expect(said(), 'read by two, shown by one').toEqual(BINDINGS);
    letGoToo();
    await settle(fixture);
    expect(said(), 'one still reads it').toEqual(['formField', 'formControl', 'ngModel']);
    letGo();
    await settle(fixture);
    expect(said(), 'its own rule: wrong, and left').toEqual(BINDINGS);
    done();
  });
});

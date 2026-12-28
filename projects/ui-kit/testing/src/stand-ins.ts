// What jsdom lacks and the kit's parts use, each supplied only where the environment has none of its own: a dialog's
// `showModal()` and `close()`, the `popover` attribute's `showPopover()` and `hidePopover()`, `IntersectionObserver` and
// `ResizeObserver`. A host's test setup calls it once:
//
//     import { installJsdomStandIns } from '@naswerks/ui-kit/testing';
//     installJsdomStandIns();
//
// A function, never a file imported for its effect alone: the package is marked free of side effects, and a test build drops a
// bare import of such a file. Each stand-in is the least that lets a part run: a dialog opens and closes with its `open` attribute
// and its `close` event, a popover toggles its `:popover-open` state as an attribute, and the observers observe nothing.
// Answers the names of the stand-ins it installed.
/** Adds the browser features that jsdom is missing, such as dialogs and popovers. Call it once in your test setup. */
export function installJsdomStandIns(target: typeof globalThis = globalThis): string[] {
  const installed: string[] = [];
  const view = target as unknown as {
    HTMLDialogElement?: typeof HTMLDialogElement;
    HTMLElement?: typeof HTMLElement;
    IntersectionObserver?: unknown;
    ResizeObserver?: unknown;
  };

  const Dialog = view.HTMLDialogElement;
  if (Dialog && typeof Dialog.prototype.showModal !== 'function') {
    Dialog.prototype.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    installed.push('HTMLDialogElement.showModal');
  }
  if (Dialog && typeof Dialog.prototype.show !== 'function') {
    Dialog.prototype.show = function show(this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    installed.push('HTMLDialogElement.show');
  }
  if (Dialog && typeof Dialog.prototype.close !== 'function') {
    Dialog.prototype.close = function close(this: HTMLDialogElement, returnValue?: string) {
      if (!this.hasAttribute('open')) return;
      this.removeAttribute('open');
      if (returnValue !== undefined) this.returnValue = returnValue;
      this.dispatchEvent(new Event('close'));
    };
    installed.push('HTMLDialogElement.close');
  }

  const Element = view.HTMLElement;
  if (Element && typeof (Element.prototype as Partial<HTMLElement>).showPopover !== 'function') {
    Object.assign(Element.prototype, {
      showPopover(this: HTMLElement) {
        this.setAttribute('data-popover-open', '');
      },
      hidePopover(this: HTMLElement) {
        this.removeAttribute('data-popover-open');
      },
      togglePopover(this: HTMLElement, force?: boolean) {
        const open = force ?? !this.hasAttribute('data-popover-open');
        if (open) this.setAttribute('data-popover-open', '');
        else this.removeAttribute('data-popover-open');
        return open;
      },
    });
    installed.push('HTMLElement.showPopover', 'HTMLElement.hidePopover');
  }

  class NothingObserved {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
    takeRecords(): [] {
      return [];
    }
  }
  if (typeof view.IntersectionObserver !== 'function') {
    view.IntersectionObserver = class extends NothingObserved {
      readonly root = null;
      readonly rootMargin = '0px';
      readonly thresholds: readonly number[] = [0];
    };
    installed.push('IntersectionObserver');
  }
  if (typeof view.ResizeObserver !== 'function') {
    view.ResizeObserver = class extends NothingObserved {};
    installed.push('ResizeObserver');
  }
  return installed;
}

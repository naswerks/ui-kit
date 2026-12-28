/** What can hold focus, before asking the browser: each is tried, and one that is hidden or disabled takes none. */
const FOCUSABLE =
  'a[href], area[href], button, input, select, textarea, summary, iframe, audio[controls], video[controls], [contenteditable], [tabindex]';

/**
 * Opens a dialog, modal or beside the page, with focus inside it. The browser chooses what holds focus, and its choice stays. Safari
 * chooses from the style the dialog had while closed: a closed `modal` is hidden, so it finds nothing to focus and leaves focus on the
 * page. There this makes the choice the other browsers make: the `autofocus`, or the first thing Tab reaches, or the dialog itself.
 */
export function openDialog(dialog: HTMLDialogElement, modal = true): void {
  if (modal) dialog.showModal();
  else dialog.show();
  const root = dialog.getRootNode() as Document | ShadowRoot;
  if (dialog.contains(root.activeElement)) return;
  const inside = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const choices = [
    ...[dialog, ...inside].filter((element) => element.matches('[autofocus]')),
    ...inside.filter((element) => !element.matches('[tabindex^="-"]')),
    dialog,
  ];
  for (const element of choices) {
    element.focus();
    if (root.activeElement === element) return;
  }
}

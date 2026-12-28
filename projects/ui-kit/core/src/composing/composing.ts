/** The key code of a key an input method takes: Safari sends the last key of a composition with this and `isComposing` false. */
const COMPOSING_KEY_CODE = 229;

/** Whether an input method is composing with a key, such as the Enter or the Escape that ends a composition: the text box's own. */
export function isComposing(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === COMPOSING_KEY_CODE;
}

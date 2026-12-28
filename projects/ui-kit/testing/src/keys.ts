/** Key codes for keyboard events in tests. */
export const NAS_KEY = { tab: 9, enter: 13, escape: 27, space: 32, up: 38, down: 40 } as const;

/** Presses a key on an element. */
export function pressKey(target: EventTarget, key: string, keyCode: number): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  Object.defineProperty(event, 'keyCode', { get: () => keyCode });
  target.dispatchEvent(event);
  return event;
}

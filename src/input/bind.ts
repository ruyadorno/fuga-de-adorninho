import { type Intent, type Intents, intentForKey } from './intents';

/**
 * Wires the three on-screen buttons and the keyboard to the intents.
 *
 * Touches are tracked per pointer, so three fingers can hold three buttons at
 * once, and a thumb can slide from one button to the next without lifting.
 */
export function bindInputs(intents: Intents, actions: HTMLElement, view?: HTMLElement): void {
  const buttons = Array.from(actions.querySelectorAll<HTMLElement>('[data-intent]'));
  const held = new Map<number, Intent>();

  const buttonAt = (x: number, y: number): Intent | undefined => {
    for (const b of buttons) {
      const r = b.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return b.dataset.intent as Intent;
    }
    return undefined;
  };

  const update = (e: PointerEvent): void => {
    const now = buttonAt(e.clientX, e.clientY);
    const before = held.get(e.pointerId);
    if (now === before) return;
    const source = `pointer:${e.pointerId}`;
    if (before) intents.release(before, source);
    if (now) {
      intents.press(now, source);
      held.set(e.pointerId, now);
    } else {
      held.delete(e.pointerId);
    }
  };

  const end = (e: PointerEvent): void => {
    const before = held.get(e.pointerId);
    if (before) intents.release(before, `pointer:${e.pointerId}`);
    held.delete(e.pointerId);
    tracked.delete(e.pointerId);
  };

  // A pointer that went down on the button row is followed until it lifts, wherever it goes.
  const tracked = new Set<number>();
  actions.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    tracked.add(e.pointerId);
    update(e);
  });
  window.addEventListener('pointermove', (e) => {
    if (tracked.has(e.pointerId)) update(e);
  });
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  actions.addEventListener('contextmenu', (e) => e.preventDefault());
  view?.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target instanceof HTMLCanvasElement) intents.tap();
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    const intent = intentForKey(e.code);
    if (!intent) return;
    e.preventDefault();
    intents.press(intent, `key:${e.code}`);
  });
  window.addEventListener('keyup', (e) => {
    const intent = intentForKey(e.code);
    if (intent) intents.release(intent, `key:${e.code}`);
  });
  window.addEventListener('blur', () => {
    held.clear();
    tracked.clear();
    intents.releaseAll();
  });

  // The buttons light up for any source, so a key press shows on screen too.
  const byIntent = new Map(buttons.map((b) => [b.dataset.intent as Intent, b]));
  intents.onChange((intent, down) => byIntent.get(intent)?.classList.toggle('down', down));
}

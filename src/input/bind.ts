import { Fingers } from './fingers';
import { type Intent, type Intents, intentForKey } from './intents';

/**
 * Wires the three on-screen buttons and the keyboard to the intents.
 *
 * Touches are tracked per finger, so three fingers can hold three buttons at
 * once, and a thumb can slide from one button to the next without lifting.
 */
export function bindInputs(intents: Intents, actions: HTMLElement, view?: HTMLElement): void {
  const buttons = Array.from(actions.querySelectorAll<HTMLElement>('[data-intent]'));

  const buttonAt = (x: number, y: number): Intent | undefined => {
    for (const b of buttons) {
      const r = b.getBoundingClientRect();
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return b.dataset.intent as Intent;
    }
    return undefined;
  };

  // Fingers on a touch screen. Every touch event lists all the fingers that are down, so the
  // buttons are read from that list each time and never from a count of who came and who left:
  // a phone that drops a "finger lifted" event (it happens with several fingers at once) is put
  // right by the very next touch. A finger belongs to the row it first touched, wherever it goes.
  const touchEvents = 'ontouchstart' in window;
  const fingers = new Fingers(intents, 'touch');
  const readTouches = (e: TouchEvent): void => {
    const down: Array<[number, Intent | undefined]> = [];
    for (const t of Array.from(e.touches)) {
      if (t.target instanceof Node && actions.contains(t.target)) {
        down.push([t.identifier, buttonAt(t.clientX, t.clientY)]);
      }
    }
    fingers.sync(down);
  };
  if (touchEvents) {
    for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel'] as const) {
      window.addEventListener(type, readTouches, { capture: true, passive: true });
    }
  }

  // The mouse, a pen, and touch where the browser has no touch events. A pointer that went down
  // on the button row is followed until it lifts, wherever it goes.
  const pointers = new Fingers(intents, 'pointer');
  const tracked = new Set<number>();
  const byTouchEvents = (e: PointerEvent): boolean => touchEvents && e.pointerType === 'touch';
  actions.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    if (byTouchEvents(e)) return;
    tracked.add(e.pointerId);
    pointers.at(e.pointerId, buttonAt(e.clientX, e.clientY));
  });
  window.addEventListener('pointermove', (e) => {
    if (tracked.has(e.pointerId)) pointers.at(e.pointerId, buttonAt(e.clientX, e.clientY));
  });
  const end = (e: PointerEvent): void => {
    tracked.delete(e.pointerId);
    pointers.lift(e.pointerId);
  };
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

  // Nothing stays held when the game is left: another window, another app, a locked phone.
  // A finger still on the glass is remembered, so it does not press again by just staying there.
  const letGo = (): void => {
    pointers.clear();
    tracked.clear();
    intents.releaseAll();
  };
  window.addEventListener('blur', letGo);
  window.addEventListener('pagehide', letGo);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) letGo();
  });

  // The buttons light up for any source, so a key press shows on screen too.
  const byIntent = new Map(buttons.map((b) => [b.dataset.intent as Intent, b]));
  intents.onChange((intent, down) => byIntent.get(intent)?.classList.toggle('down', down));
}

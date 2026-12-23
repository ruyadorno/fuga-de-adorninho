import { describe, expect, it } from 'vitest';
import { Intents, intentForKey } from '../src/input/intents';

describe('intents', () => {
  it('holds an intent while any source holds it', () => {
    const i = new Intents();
    i.press('sprint', 'pointer:1');
    i.press('sprint', 'key:KeyS');
    i.release('sprint', 'pointer:1');
    expect(i.isDown('sprint')).toBe(true);
    i.release('sprint', 'key:KeyS');
    expect(i.isDown('sprint')).toBe(false);
  });

  it('reports a press once, and only on the first source', () => {
    const i = new Intents();
    i.press('jump', 'a');
    i.press('jump', 'b');
    expect(i.takePress('jump')).toBe(true);
    expect(i.takePress('jump')).toBe(false);
    i.release('jump', 'a');
    expect(i.isDown('jump')).toBe(true);
    i.release('jump', 'b');
    expect(i.isDown('jump')).toBe(false);
  });

  it('counts a second press from a source that never let go, like a key whose key-up was lost', () => {
    const i = new Intents();
    i.press('jump', 'key:KeyD');
    expect(i.takePress('jump')).toBe(true);
    i.press('jump', 'key:KeyD');
    expect(i.takePress('jump')).toBe(true);
    i.release('jump', 'key:KeyD');
    expect(i.isDown('jump')).toBe(false);
  });

  it('tracks three intents at once', () => {
    const i = new Intents();
    i.press('duck', 'pointer:1');
    i.press('sprint', 'pointer:2');
    i.press('jump', 'pointer:3');
    expect([i.isDown('duck'), i.isDown('sprint'), i.isDown('jump')]).toEqual([true, true, true]);
  });

  it('tells listeners about changes, and releaseAll clears everything', () => {
    const i = new Intents();
    const seen: string[] = [];
    i.onChange((intent, down) => seen.push(`${intent}:${down}`));
    i.press('duck', 'x');
    i.press('jump', 'y');
    i.releaseAll();
    expect(seen).toEqual(['duck:true', 'jump:true', 'duck:false', 'jump:false']);
    expect(i.isDown('duck')).toBe(false);
  });

  it('ignores a release from a source that never pressed', () => {
    const i = new Intents();
    i.press('jump', 'thumb');
    i.release('jump', 'ghost');
    expect(i.isDown('jump')).toBe(true);
  });

  it('maps A, S and D to duck, sprint and jump', () => {
    expect(intentForKey('KeyA')).toBe('duck');
    expect(intentForKey('KeyS')).toBe('sprint');
    expect(intentForKey('KeyD')).toBe('jump');
    expect(intentForKey('KeyQ')).toBeUndefined();
  });
});

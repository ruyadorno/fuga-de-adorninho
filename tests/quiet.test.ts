import { describe, expect, it } from 'vitest';
import { clearings, company, quietSpans, shown } from '../src/game/quiet';

/** Sand, a child's hole, sand, the tide with a short island in it, sand, and more tide far on. */
const FLOORS = [
  { x: 0, w: 1000 },
  { x: 1040, w: 960 },
  { x: 2800, w: 120 },
  { x: 3600, w: 2000 },
  { x: 6000, w: 500 },
];

describe('the deserted stretches of a beach', () => {
  const spans = quietSpans(FLOORS, 58, 400);

  it('are where the tide is in: a hole is not one, and a short island does not end one', () => {
    expect(spans).toEqual([
      [2000, 3600],
      [5600, 6000],
    ]);
  });

  it('leave a strip empty for as long as any of the water is in view, and end it where nothing stands', () => {
    const gaps = [10, 130, 300];
    const cleared = clearings(spans, 0.7, 0, 240, gaps, 400);
    for (const [k, [a, b]] of cleared.entries()) {
      const [x0, x1] = spans[k]!;
      expect(a).toBeLessThanOrEqual((x0 - 240) * 0.7);
      expect(b).toBeGreaterThanOrEqual(x1 * 0.7 + 240);
      // Each end is at a gap of the strip, and no further out than the strip is long.
      for (const end of [a, b]) expect(gaps).toContain(((end % 400) + 400) % 400);
      expect((x0 - 240) * 0.7 - a).toBeLessThan(400);
      expect(b - (x1 * 0.7 + 240)).toBeLessThan(400);
    }
    // With any of the water in view, nothing of the strip is drawn.
    for (const [x0, x1] of spans) {
      for (let camX = x0 - 240; camX <= x1; camX += 7) expect(shown(Math.round(camX * 0.7), 240, cleared)).toBeNull();
    }
  });

  it('draw the strip whole far from the water, and in one piece up to the clearing', () => {
    const cleared = clearings(spans, 0.7, 0, 240, [10, 130, 300], 400);
    expect(shown(0, 240, cleared)).toEqual([0, 240]);
    const [a] = cleared[0]!;
    expect(shown(a - 100, 240, cleared)).toEqual([a - 100, a]);
    const b = cleared[0]![1];
    expect(shown(b - 100, 240, cleared)).toEqual([b, b + 140]);
  });

  it('send whoever is on the sea away before the water comes into view', () => {
    expect(company(0, 240, spans, 300)).toBe(1);
    expect(company(2000 - 240 - 150, 240, spans, 300)).toBeCloseTo(0.5);
    expect(company(2000 - 240, 240, spans, 300)).toBe(0);
    expect(company(3000, 240, spans, 300)).toBe(0);
    expect(company(3600 + 300, 240, spans, 300)).toBe(1);
  });
});

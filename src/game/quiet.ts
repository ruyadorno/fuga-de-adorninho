/**
 * The deserted stretches of a beach: where the tide is in across the lane, nobody is on the sand
 * behind it and no palm stands there, so that the water cuts nothing in two. The view asks here
 * what of each strip of its scenery to draw.
 */

export type Span = [number, number];

/**
 * The stretches of water in a level, from where its floors end to where they begin again.
 * A gap narrower than `least` is a hole in the sand and not the tide, and an island shorter
 * than `join` does not bring the people back: the water on both sides of it is one stretch.
 */
export function quietSpans(floors: Array<{ x: number; w: number }>, least: number, join: number): Span[] {
  const sorted = [...floors];
  sorted.sort((a, b) => a.x - b.x);
  const out: Span[] = [];
  for (let i = 0; i + 1 < sorted.length; i++) {
    const x0 = sorted[i]!.x + sorted[i]!.w;
    const x1 = sorted[i + 1]!.x;
    if (x1 - x0 < least) continue;
    const last = out[out.length - 1];
    if (last && x0 - last[1] < join) last[1] = x1;
    else out.push([x0, x1]);
  }
  return out;
}

/**
 * What a strip of scenery leaves out for those stretches, in its own pixels: a strip moves at
 * `factor` of the camera's pace, so what is seen while any of the water is in view is longer or
 * shorter than the water. Each end is moved outward to a place where the strip is empty
 * (`gaps`, in a strip `w` long that repeats), so that it never ends in the middle of somebody.
 */
export function clearings(spans: Span[], factor: number, offset: number, view: number, gaps: number[], w: number): Span[] {
  const before = (x: number): number => {
    let best = Number.NEGATIVE_INFINITY;
    for (const g of gaps) best = Math.max(best, g + Math.floor((x - g) / w) * w);
    return gaps.length ? best : x;
  };
  const after = (x: number): number => {
    let best = Number.POSITIVE_INFINITY;
    for (const g of gaps) best = Math.min(best, g + Math.ceil((x - g) / w) * w);
    return gaps.length ? best : x;
  };
  return spans.map(([x0, x1]) => [before((x0 - view) * factor + offset), after(x1 * factor + offset + view)]);
}

/**
 * The part of a strip to draw when the view shows it from `left` on, `view` pixels of it: what
 * is left of [left, left + view] outside every clearing, or nothing. A clearing is always longer
 * than the view, so what is left is in one piece.
 */
export function shown(left: number, view: number, cleared: Span[]): Span | null {
  let from = left;
  let to = left + view;
  for (const [a, b] of cleared) {
    if (a <= from && b > from) from = b;
    if (a < to && b >= to) to = a;
  }
  return to > from ? [from, to] : null;
}

/**
 * How much of whoever is out on the sea still shows, 0 to 1, with the camera at `camX`: all of
 * them far from the water in the lane, none while any of it is in view, and they come and go
 * over `ramp` pixels of running before and after it.
 */
export function company(camX: number, view: number, spans: Span[], ramp: number): number {
  let least = 1;
  for (const [x0, x1] of spans) {
    const away = Math.max(x0 - (camX + view), camX - x1);
    least = Math.min(least, Math.max(0, Math.min(1, away / ramp)));
  }
  return least;
}

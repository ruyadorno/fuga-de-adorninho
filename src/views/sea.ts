/**
 * The sea behind the beach of Scenario 4, painted as it moves: swells that rise far out, come
 * in, break and run up the sand. It is a small picture (one view wide, the water's height tall)
 * painted again every frame from the still water and a handful of colours, both written by
 * tools/art/build_beach.py. No Phaser here: it fills an array of pixels.
 *
 * The same sums as the sketches' painter (`Sea` in tools/art/beach.py), so the game's sea is the
 * approved one.
 */
export interface SeaArt {
  colours: Record<'dark' | 'face' | 'lip' | 'foam' | 'fshade' | 'wash' | 'glint', string>;
  /** How strongly the light on the water shows, 0 to 1, and how many glints there are. */
  glint: number;
  glints: number;
  /** Where the sun stands, when it is low: its road of light is under it. */
  sun?: number;
}

/** A wave is born every PERIOD seconds and takes LIFE seconds to reach the sand. */
export const SEA_PERIOD = 2.7;
export const SEA_LIFE = 10.8;

type RGB = [number, number, number];

function rgb(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A number from 0 to 1 that depends only on the whole numbers given: the same every time. */
export function hash01(...keys: number[]): number {
  let n = 1469598103;
  for (const v of keys) n = Math.imul(n ^ (v | 0), 16777619) >>> 0;
  n ^= n >>> 15;
  n = Math.imul(n, 2246822519) >>> 0;
  n ^= n >>> 13;
  return (n & 0xffff) / 65535;
}

const mod = (a: number, b: number): number => ((a % b) + b) % b;

export interface Wave {
  /** Which wave it is, counted from the start of time. */
  i: number;
  /** How far in it has come: 0 at the horizon, 1 on the sand. */
  f: number;
  /** How fast it goes by as the view moves. */
  par: number;
}

export class Sea {
  /** The waves of the last picture painted, furthest first. */
  waves: Wave[] = [];
  private col: Record<keyof SeaArt['colours'], RGB>;

  /**
   * `base` is the still water as RGBA rows, `width` wide, its first row at the horizon.
   * `horizon` and `shore` are rows of the view.
   */
  constructor(
    private base: Uint8ClampedArray,
    readonly width: number,
    readonly horizon: number,
    readonly shore: number,
    private art: SeaArt,
  ) {
    const c = art.colours;
    this.col = { dark: rgb(c.dark), face: rgb(c.face), lip: rgb(c.lip), foam: rgb(c.foam), fshade: rgb(c.fshade), wash: rgb(c.wash), glint: rgb(c.glint) };
  }

  get rows(): number {
    return this.base.length / 4 / this.width;
  }

  /** The row a wave is at when it has come `f` of the way in. */
  waveY(f: number): number {
    return this.horizon + 7 + (this.shore - this.horizon - 7) * f ** 1.35;
  }

  /** The row of a wave's crest at a column of the world, how tall it stands, and how far gone it is in breaking (0 or less: not yet). */
  crest(i: number, f: number, xw: number): [number, number, number] {
    const y = this.waveY(f) + 1.4 * Math.sin(xw / 43 + i * 2.1) * (0.4 + f) + 0.8 * Math.sin(xw / 17 + i);
    const fb = 0.52 + 0.15 * Math.sin(xw / 101 + i * 1.3) + 0.05 * Math.sin(xw / 29 + i * 5);
    const h = 1 + 6 * Math.min(f, fb + 0.06);
    const b = (f - fb) / Math.max(0.05, 1 - fb);
    return [y, h, b];
  }

  /** How far up the wet sand the last wave has run, in pixels past the shore line. */
  runUp(t: number): number {
    const ph = mod(t, SEA_PERIOD) / SEA_PERIOD;
    return 7.5 * (ph < 0.3 ? Math.sin((Math.min(ph / 0.3, 1) * Math.PI) / 2) : (1 - (ph - 0.3) / 0.7) ** 1.4);
  }

  /** The row something afloat sits at, `d` of the way in from the horizon, with the swell lifting it as it passes. */
  floatY(d: number, t: number, x: number): number {
    const y = this.horizon + 3 + d * (this.shore - this.horizon - 10);
    let lift = 0;
    for (const w of this.waves) {
      const dy = this.waveY(w.f) - y;
      if (dy > -3 && dy < 5) lift = Math.max(lift, (1 + 5 * w.f) * (1 - Math.abs(dy - 1) / 4));
    }
    return y - lift + 0.8 * Math.sin(t * 2.2 + x * 0.05);
  }

  /** Paints the sea into `out` (RGBA, the size of the still water) as it is at `t` seconds with the view's left edge at `cam`. */
  paint(out: Uint8ClampedArray, cam: number, t: number): void {
    const { width: W, horizon: HZ, shore, col } = this;
    const rows = this.rows;
    out.set(this.base);
    const put = (x: number, y: number, r: number, g: number, bl: number, k: number): void => {
      const row = y - HZ;
      if (row < 0 || row >= rows || x < 0 || x >= W) return;
      const o = (row * W + x) * 4;
      out[o] = out[o]! * (1 - k) + r * k;
      out[o + 1] = out[o + 1]! * (1 - k) + g * k;
      out[o + 2] = out[o + 2]! * (1 - k) + bl * k;
    };
    const mix = (x: number, y: number, c: RGB, k: number): void => put(x, y, c[0], c[1], c[2], k);
    const blend = (x: number, y: number, a: RGB, ka: number, b: RGB, kb: number, k: number): void => put(x, y, a[0] * ka + b[0] * kb, a[1] * ka + b[1] * kb, a[2] * ka + b[2] * kb, k);

    // the light on the water
    const tick = Math.floor(t * 3);
    const deep = shore - HZ;
    for (let n = 0; n < this.art.glints; n++) {
      const d = hash01(n, 7) ** 1.6;
      const y = HZ + 1 + Math.floor(d * (deep - 6));
      const x = Math.floor(mod(hash01(n, 3) * 520 - cam * (0.04 + 0.3 * d), 520)) - 140;
      const ln = 2 + Math.floor(hash01(n, 5) * (3 + 9 * d));
      if (hash01(n, tick) < 0.3 || x + ln < 0 || x >= W) continue;
      if (this.art.sun !== undefined && Math.abs(x - this.art.sun) > 14 + d * 70 && hash01(n, 11) < 0.7) continue;
      for (let xx = Math.max(0, x); xx < Math.min(W, x + ln); xx++) mix(xx, y, col.glint, this.art.glint);
    }

    // the waves, the oldest (nearest) last
    const i0 = Math.floor(t / SEA_PERIOD);
    this.waves = [];
    for (let i = i0 - 4; i <= i0; i++) {
      const f = (t - i * SEA_PERIOD) / SEA_LIFE;
      if (!(f > 0.02 && f < 1)) continue;
      const par = 0.06 + 0.32 * f;
      this.waves.push({ i, f, par });
      for (let x = 0; x < W; x++) {
        const xw = x + cam * par;
        const [y, h, b] = this.crest(i, f, xw);
        const yc = Math.round(y);
        const top = Math.round(y - h);
        if (yc >= shore + 2) continue;
        if (b <= 0) {
          // a swell: a lit face and a shadow under it
          const k = 0.25 + 0.6 * Math.min(1, f / 0.5);
          for (let yy = Math.max(HZ + 1, top); yy < Math.min(shore, yc); yy++) {
            const e = (yy - top) / Math.max(1, h);
            if (yy === top && f > 0.2) mix(x, yy, col.lip, k);
            else blend(x, yy, col.face, 1 - e * 0.5, col.dark, e * 0.5, k);
          }
          if (yc < shore) mix(x, yc, col.dark, 0.45);
          continue;
        }
        // breaking: a band of foam that thins as it runs out, and lace behind it
        const cell = Math.floor(Math.floor(xw) / 2);
        const thick = (2.2 + 4.2 * f) * (1 - 0.55 * b) + 1.6 * hash01(Math.floor(Math.floor(xw) / 3), i);
        const t0 = Math.round(y - thick);
        for (let yy = Math.max(HZ + 1, t0); yy < Math.min(shore + 1, yc + 1); yy++) {
          if (b > 0.45 && hash01(cell, yy, i) < (b - 0.45) * 1.5) continue;
          mix(x, yy, yy < yc - 1 || thick < 2.5 ? col.foam : col.fshade, 1);
        }
        for (let yy = Math.max(HZ + 1, t0 - Math.floor(7 * b) - 1); yy < t0; yy++) {
          if (hash01(cell, yy, i, 9) < 0.34 * (1 - b * 0.6)) mix(x, yy, col.foam, 0.6);
        }
        if (b < 0.25 && t0 - 1 > HZ && hash01(cell, i, tick) < 0.3) mix(x, t0 - 1 - Math.floor(hash01(Math.floor(xw), tick) * 2), col.foam, 1);
      }
    }

    // the wash on the wet sand
    const run = this.runUp(t);
    for (let x = 0; x < W; x++) {
      const xw = x + cam * 0.4;
      const cell = Math.floor(Math.floor(xw) / 2);
      const e = Math.round(shore + run + 1.6 * Math.sin(xw / 23 + t * 0.7) + Math.sin(xw / 9));
      for (let yy = shore - 1; yy < e; yy++) mix(x, yy, col.wash, 0.65);
      mix(x, e, col.foam, 1);
      if (hash01(cell, 4) < 0.6 && e - 1 >= shore) mix(x, e - 1, col.foam, 1);
      for (let yy = e + 1; yy < shore + 9; yy++) if (hash01(cell, yy, 2) < 0.1) mix(x, yy, col.foam, 0.5);
    }
  }
}

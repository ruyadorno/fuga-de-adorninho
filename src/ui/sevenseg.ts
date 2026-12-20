/** Seven-segment digits drawn as SVG polygons, with dim ghost segments behind the lit ones. */
const SEGS: Readonly<Record<string, string>> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abfgcd',
  '-': 'g',
  ' ': '',
};

const H = 100; // digit height in SVG units
const W = H * 0.54;
const T = H * 0.135;
const G = H * 0.022;
const SLANT = 0.1;
const STEP = W + H * 0.2;
const NS = 'http://www.w3.org/2000/svg';

function segmentPoints(x: number): Record<string, string> {
  const P = (px: number, py: number): string => `${(x + px + (H - py) * SLANT).toFixed(2)},${py.toFixed(2)}`;
  const hz = (yc: number): string => {
    const xa = T / 2 + G;
    const xb = W - T / 2 - G;
    return [P(xa, yc), P(xa + T / 2, yc - T / 2), P(xb - T / 2, yc - T / 2), P(xb, yc), P(xb - T / 2, yc + T / 2), P(xa + T / 2, yc + T / 2)].join(' ');
  };
  const vt = (xc: number, ya: number, yb: number): string => {
    const a = ya + G;
    const b = yb - G;
    return [P(xc, a), P(xc + T / 2, a + T / 2), P(xc + T / 2, b - T / 2), P(xc, b), P(xc - T / 2, b - T / 2), P(xc - T / 2, a + T / 2)].join(' ');
  };
  return {
    a: hz(T / 2),
    g: hz(H / 2),
    d: hz(H - T / 2),
    f: vt(T / 2, T / 2, H / 2),
    b: vt(W - T / 2, T / 2, H / 2),
    e: vt(T / 2, H / 2, H - T / 2),
    c: vt(W - T / 2, H / 2, H - T / 2),
  };
}

/** Which segments are lit for a character. Exported for tests. */
export function litSegments(ch: string): string {
  return SEGS[ch] ?? '';
}

export class SevenSeg {
  private readonly digits: Map<string, SVGPolygonElement>[] = [];
  private text = '';

  constructor(
    svg: SVGSVGElement,
    private readonly length: number,
  ) {
    const width = STEP * length - H * 0.2 + H * SLANT;
    svg.setAttribute('viewBox', `0 0 ${width.toFixed(2)} ${H}`);
    svg.style.aspectRatio = `${width} / ${H}`;
    for (let i = 0; i < length; i++) {
      const map = new Map<string, SVGPolygonElement>();
      for (const [name, points] of Object.entries(segmentPoints(i * STEP))) {
        const poly = document.createElementNS(NS, 'polygon');
        poly.setAttribute('points', points);
        svg.appendChild(poly);
        map.set(name, poly);
      }
      this.digits.push(map);
    }
  }

  /** Shows text right-aligned. Characters the display cannot draw show as blanks. */
  set(text: string): void {
    const t = text.slice(-this.length).padStart(this.length, ' ');
    if (t === this.text) return;
    this.text = t;
    for (let i = 0; i < this.length; i++) {
      const lit = litSegments(t[i]!);
      for (const [name, poly] of this.digits[i]!) poly.classList.toggle('on', lit.includes(name));
    }
  }
}

// Helpers to write a level as a Tiled JSON map (object layers only).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SIZES = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/game/hazardSizes.json', import.meta.url)), 'utf8'));
export const PERCHES = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/game/platformSizes.json', import.meta.url)), 'utf8'));
export const G = 204; // the floor line
export const HEIGHT = 240;

export class LevelBuilder {
  constructor(id, width, parTime) {
    this.id = id;
    this.width = width;
    this.parTime = parTime;
    /** Seconds the phase takes by its written way, where it has one: what "Early for once" is measured against. */
    this.fastTime = undefined;
    this.layers = { solids: [], hazards: [], pickups: [], marks: [], scenery: [] };
    this.nextId = 1;
  }

  obj(layer, o) {
    this.layers[layer].push({ id: this.nextId++, rotation: 0, visible: true, type: '', width: 0, height: 0, ...o });
    return this;
  }

  /** Floor from x0 to x1. Leave gaps between calls for pits. */
  floor(x0, x1, y = G) {
    return this.obj('solids', { name: 'floor', x: x0, y, width: x1 - x0, height: HEIGHT - y + 64 });
  }

  /** A solid block standing on the floor: a wall to jump onto. */
  block(x, w, h, name = 'block') {
    return this.obj('solids', { name, x, y: G - h, width: w, height: h });
  }

  /** A thin platform he can jump up through. top is its height above the floor. */
  platform(x, w, top, name = 'platform') {
    return this.obj('solids', { name, x, y: G - top, width: w, height: 6, properties: [{ name: 'oneWay', type: 'bool', value: true }] });
  }

  /** A piece of furniture or street kit to stand on, by name. Its width and height come from platformSizes.json. */
  perch(name, x, up = 0) {
    const size = PERCHES[name];
    if (!size) throw new Error(`No size for "${name}" in platformSizes.json`);
    return this.platform(x, size[0], size[1] + up, name);
  }

  /** An obstacle by name, standing on the floor (or on `base` pixels above it) with its left edge at x. */
  hazard(kind, x, base = 0) {
    const size = SIZES[kind];
    if (!size) throw new Error(`No size for obstacle "${kind}" in hazardSizes.json`);
    return this.obj('hazards', { name: kind, x, y: G - base - size[1], width: size[0], height: size[1] });
  }

  pao(x, y) {
    return this.obj('pickups', { name: 'pao', x: Math.round(x), y: Math.round(y), point: true });
  }

  /** A row of pão de queijo. up is the height of their centres above the floor. */
  paoRow(x, count, up = 14, gap = 16) {
    for (let i = 0; i < count; i++) this.pao(x + i * gap, G - up);
    return this;
  }

  /** An arc of pão de queijo that follows a jump. */
  paoArc(x, width, height, count, up = 22) {
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0.5 : i / (count - 1);
      this.pao(x + u * width, G - up - height * 4 * u * (1 - u));
    }
    return this;
  }

  hibiscus(x, up) {
    return this.obj('pickups', { name: 'hibiscus', x, y: G - up, point: true });
  }

  /** An extra life. Hide it somewhere that takes a trick to reach. */
  life(x, up) {
    return this.obj('pickups', { name: 'life', x, y: G - up, point: true });
  }

  /** From x on, the backdrop is this place: "office", "corridor", "lobby", "street", "avenue". */
  place(name, x) {
    return this.obj('scenery', { name: `place:${name}`, x, y: G, point: true });
  }

  /** From x on, the pavement is this kind: "sp", "wave" or "concrete". It lasts until the next change. */
  pavement(name, x) {
    return this.obj('scenery', { name: `floor:${name}`, x, y: G, point: true });
  }

  mark(name, x, y = G) {
    return this.obj('marks', { name, x, y, point: true });
  }

  /** A decoration. x is its centre, and it stands on the floor unless `up` lifts it. */
  scenery(name, x, up = 0) {
    return this.obj('scenery', { name, x, y: G - up, point: true });
  }

  toJSON() {
    const layers = Object.entries(this.layers).map(([name, objects], i) => ({
      id: i + 1, name, type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, x: 0, y: 0, objects,
    }));
    const fast = this.fastTime === undefined ? [] : [{ name: 'fastTime', type: 'float', value: Math.round(this.fastTime * 10) / 10 }];
    return {
      type: 'map', version: '1.10', tiledversion: '1.11.0', orientation: 'orthogonal', renderorder: 'right-down',
      width: Math.ceil(this.width / 16), height: HEIGHT / 16, tilewidth: 16, tileheight: 16, infinite: false,
      nextlayerid: layers.length + 1, nextobjectid: this.nextId, tilesets: [],
      properties: [
        { name: 'id', type: 'string', value: this.id },
        { name: 'parTime', type: 'float', value: this.parTime },
        ...fast,
      ],
      layers,
    };
  }

  write(url) {
    writeFileSync(fileURLToPath(url), JSON.stringify(this.toJSON(), null, 1) + '\n');
    const count = (l) => this.layers[l].length;
    console.log(`${this.id}: ${this.width}px, ${count('hazards')} obstacles, ${count('pickups')} pickups, ${count('solids')} solids`);
  }
}

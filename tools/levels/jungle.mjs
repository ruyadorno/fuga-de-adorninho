// Helpers to write a forest phase of Scenario 3 as a Tiled map: the trail, the two floors
// of boughs, what he bounces on and swings from, and the way through for the test bot.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { G, LevelBuilder } from './tiled.mjs';

const SIZES = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/game/jungleSizes.json', import.meta.url)), 'utf8'));

export const LOW = 44;
export const HIGH = 88;

export class JungleBuilder extends LevelBuilder {
  constructor(id, width, parTime) {
    super(id, width, parTime);
    this.layers.vines = [];
    this.steps = [];
  }

  /** Something to stand on, by name. `top` is its height above the trail, for the things that have none of their own. */
  stand(name, x, top) {
    const size = SIZES.perches[name];
    if (!size) throw new Error(`No size for "${name}" in jungleSizes.json`);
    const up = size.top ?? top;
    if (up === undefined) throw new Error(`"${name}" needs a height`);
    const properties = [];
    const flag = (key) => size[key] && properties.push({ name: key, type: 'bool', value: true });
    if (!size.block && !size.slab) properties.push({ name: 'oneWay', type: 'bool', value: true });
    flag('hammock');
    flag('rotten');
    flag('sinks');
    const height = size.block ? up : (size.slab ?? 6);
    return this.obj('solids', { name, x, y: G - up, width: size.w, height, ...(properties.length ? { properties } : {}) });
  }

  /** A bough: 48, 80 or 112 pixels long, on the low or the high floor. */
  bough(x, w, top = LOW) {
    return this.stand(`bough-${w}`, x, top);
  }

  /** A bough that holds a step and breaks under a dive. */
  rotten(x, top = LOW) {
    return this.stand('bough-rotten', x, top);
  }

  /** Brackets of fungus up a trunk: each a hop above the last, starting `from` above the trail. The trunk is drawn behind them. */
  stairs(x, from = 16, count = 2, rise = 16, run = 36) {
    for (let i = 0; i < count; i++) this.stand('fungus', x + i * run, from + i * rise);
    return this.scenery(`tronco-${count % 2}`, x + ((count - 1) * run) / 2 + 11, -8);
  }

  /** A vine, by the x it hangs from and its length. It waits hooked back toward him. */
  vine(x, length = 100, y = 8) {
    if (!SIZES.vines.includes(length)) throw new Error(`No vine is ${length} long: ${SIZES.vines.join(', ')}`);
    return this.obj('vines', { name: 'vine', x, y, point: true, properties: [{ name: 'length', type: 'int', value: length }] });
  }

  /** An obstacle of the forest standing on the trail, or `base` pixels above it. */
  hazard(kind, x, base = 0) {
    const size = SIZES.hazards[kind];
    if (!size) return super.hazard(kind, x, base);
    return this.obj('hazards', { name: kind, x, y: G - base - size[1], width: size[0], height: size[1] });
  }

  /** Presses of the way through, in order: "130:hop 344:jump 462:duck 500:up v22:go". */
  way(text) {
    this.steps.push(...text.split(/\s+/).filter(Boolean));
    return this;
  }

  toJSON() {
    const map = super.toJSON();
    map.properties.push({ name: 'way', type: 'string', value: this.steps.join(' ') });
    return map;
  }
}

// Helpers to write a forest phase of Scenario 3 as a Tiled map: the trail, the two floors
// of boughs, what he bounces on and swings from, and the way through for the test bot.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { G, LevelBuilder } from './tiled.mjs';

const sizes = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../src/game/${name}Sizes.json`, import.meta.url)), 'utf8'));
// The forest's kit and the beach's: a beach phase is written the same way, with other things to stand on.
const FOREST = sizes('jungle');
const SHORE = sizes('beach');
const SIZES = { perches: { ...FOREST.perches, ...SHORE.perches }, hazards: { ...FOREST.hazards, ...SHORE.hazards }, vines: FOREST.vines };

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
    if (!size) throw new Error(`No size for "${name}" in jungleSizes.json or beachSizes.json`);
    const up = size.top ?? top;
    if (up === undefined) throw new Error(`"${name}" needs a height`);
    const properties = [];
    const flag = (key) => size[key] && properties.push({ name: key, type: 'bool', value: true });
    if (!size.block && !size.slab) properties.push({ name: 'oneWay', type: 'bool', value: true });
    flag('hammock');
    flag('rotten');
    flag('sinks');
    const height = size.block ? up : (size.slab ?? 6);
    this.obj('solids', { name, x, y: G - up, width: size.w, height, ...(properties.length ? { properties } : {}) });
    // What comes with it: the room over a restaurant's terrace.
    for (const [other, dx] of size.with ?? []) this.stand(other, x + dx);
    return this;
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
    // The hour a beach is painted in: "noon", "sunset" or "dusk".
    if (this.light) map.properties.push({ name: 'light', type: 'string', value: this.light });
    return map;
  }
}

/**
 * Writes a forest phase from the way it is played. `plan` gets a Trail (src/game/trailPlan.ts)
 * and says what he does and what he comes down on; the trail puts each thing where the move
 * lands. The map is then played by the bot with its own way, and every press is measured: how
 * many pixels early and late it still works, and how long that is. `tight` is the shortest a
 * press may be, in milliseconds. `light` is the hour a beach phase is painted in.
 */
export async function writeTrail(id, plan, url, { tight = 120, quiet = false, light } = {}) {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    const { Trail } = await server.ssrLoadModule('/src/game/trailPlan.ts');
    const { parseTiledLevel } = await server.ssrLoadModule('/src/game/tiled.ts');
    const { wayWindows, wayRun } = await server.ssrLoadModule('/src/game/wayBot.ts');
    const { Sim } = await server.ssrLoadModule('/src/game/sim.ts');
    const T = new Trail(id);
    plan(T);
    const laid = T.finish();
    const L = new JungleBuilder(id, laid.width, Math.round(laid.seconds * 1.2));
    for (const [method, ...args] of laid.ops) L[method](...args);
    L.way(laid.way);
    L.light = light;
    L.fastTime = laid.seconds;
    L.write(url);

    const level = parseTiledLevel(L.toJSON());
    // Lives to spare, so that a heart on the way cannot hide a scratch.
    const sim = new Sim(level, { lives: 50 });
    const lives = sim.lives;
    wayRun(sim);
    const flowers = sim.hibiscusTotal > 0 && sim.hibiscus === sim.hibiscusTotal ? 1 : 0;
    const hearts = sim.pickups.filter((pk) => pk.taken && pk.def.kind === 'life').length;
    if (sim.lives < lives + flowers + hearts) throw new Error(`${id}: the way through the map as written costs ${lives + flowers + hearts - sim.lives} of his lives: something stands where he passes`);
    if (process.env.TRAIL_DEBUG) console.log(laid.way, '\n', JSON.stringify(sim.vines), sim.player.vine, sim.player.x, sim.player.y, sim.clock, JSON.stringify(level.vines));
    if (sim.status !== 'clear' || sim.lives < lives) throw new Error(`${id}: the bot does not get through the map as written (stopped at ${sim.player.x.toFixed(0)}, ${sim.status})`);
    const windows = wayWindows(level);
    const presses = windows.filter((w) => !['up', 'run'].includes(w.step.act));
    const width = (w) => w.ms;
    const text = (w) => `${w.step.x ?? `v${w.step.angle}`}:${w.step.act} -${w.early}/+${w.late}=${w.ms}ms`;
    if (!quiet) {
      // By stretch between checkpoints: each press with how early and how late it still works. A press that
      // works 30 px either way is hardly a press: it is marked.
      const marks = [...level.checkpoints, Infinity];
      let line = [];
      let k = 0;
      for (const w of windows) {
        while ((w.step.x ?? 0) > marks[k]) {
          console.log(`  ${k}. ${line.join('  ')}`);
          line = [];
          k++;
        }
        if (presses.includes(w)) line.push(text(w) + (width(w) > 600 ? ' ~' : width(w) < 160 ? ' !' : ''));
      }
      console.log(`  ${k}. ${line.join('  ')}`);
    }
    const sorted = presses.map(width);
    sorted.sort((a, b) => a - b);
    console.log(`${id}: ${laid.seconds.toFixed(1)} s, ${presses.length} presses, shortest ${sorted[0]} ms, median ${sorted[Math.floor(sorted.length / 2)]} ms, ${sorted.filter((n) => n < 200).length} under 200 ms, ${sorted.filter((n) => n > 600).length} loose`);
    const bad = presses.filter((w) => width(w) < tight);
    if (bad.length) throw new Error(`${id}: shorter than ${tight} ms: ${bad.map(text).join(', ')}`);
  } finally {
    await server.close();
  }
}

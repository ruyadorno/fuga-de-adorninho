// Helpers to write a road of Scenario 2 as a Tiled map.
//
// A road is planned as a way through the traffic (see src/game/roadPlan.ts): which roof
// he jumps to next, after how long, and how. The planner plays that way with the game's
// own rules and works out where every vehicle has to start. This file runs the planner
// (through Vite, because it is TypeScript) and writes the result as a map.
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { HEIGHT, LevelBuilder } from './tiled.mjs';

export const ROAD = 226; // the line the near lane's tyres run on
const FAR_LANE = 16; // keep in step with ROAD.farLane in src/tuning.ts

const round = (n) => Math.round(n * 1000) / 1000;
const keysText = (keys) => keys.map((k) => `${round(k.at)}:${round(k.v)}`).join(' ');

/** Lays the plan out and writes public/assets/levels/<id>.json. `light` is "night" or "dawn". */
export async function writeRoad(plan, light, url) {
  const root = fileURLToPath(new URL('../..', import.meta.url));
  const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
  let laid;
  let kinds;
  try {
    ({ VEHICLES: kinds } = await server.ssrLoadModule('/src/game/traffic.ts'));
    laid = (await server.ssrLoadModule('/src/game/roadPlan.ts')).layRoad({ road: ROAD, ...plan });
  } finally {
    await server.close();
  }
  const { level, tags, landings } = laid;
  const traffic = level.traffic;
  const L = new LevelBuilder(plan.id, 0, level.parTime);
  L.fastTime = laid.seconds;
  L.layers = { traffic: [], pickups: [], things: [] };
  traffic.vehicles.forEach((v, i) => {
    const kind = kinds[v.kind];
    const properties = [
      { name: 'lane', type: 'float', value: v.lane },
      { name: 'tag', type: 'string', value: tags[i] },
    ];
    if (v.keys?.length) properties.push({ name: 'keys', type: 'string', value: keysText(v.keys) });
    if (v.exit !== undefined) properties.push({ name: 'exit', type: 'float', value: round(v.exit) });
    if (i === traffic.start) properties.push({ name: 'role', type: 'string', value: 'start' });
    if (i === traffic.finish) properties.push({ name: 'role', type: 'string', value: 'finish' });
    const cp = traffic.checkpoints.find((c) => c.vehicle === i);
    if (cp) properties.push({ name: 'checkpoint', type: 'float', value: round(cp.at) });
    L.obj('traffic', { name: `${v.kind}:${v.paint}`, x: round(v.x), y: ROAD - v.lane * FAR_LANE + 1 - kind.h, width: kind.w, height: kind.h, properties });
  });
  for (const p of level.pickups) {
    L.obj('pickups', { name: p.kind, x: round(traffic.vehicles[p.on].x + p.x), y: round(p.y), point: true, properties: [{ name: 'on', type: 'string', value: tags[p.on] }] });
  }
  for (const h of level.hazards) {
    const properties = Object.entries(h.props ?? {}).map(([name, value]) =>
      name === 'on' || name === 'cue' ? { name, type: 'string', value: tags[value] } : typeof value === 'number' ? { name, type: 'float', value: round(value) } : { name, type: 'string', value: String(value) },
    );
    const on = traffic.vehicles[h.props?.on];
    L.obj('things', { name: h.kind, x: round(h.x || (on ? on.x + (h.props?.dx ?? 0) : 0)), y: round(h.y), point: true, properties });
  }
  const xs = traffic.vehicles.map((v) => v.x + kinds[v.kind].w);
  L.width = Math.ceil(Math.max(...xs) / 16) * 16;
  const map = L.toJSON();
  map.height = HEIGHT / 16;
  map.properties.push(
    { name: 'light', type: 'string', value: light },
    { name: 'road', type: 'int', value: ROAD },
    { name: 'pace', type: 'float', value: traffic.pace },
    { name: 'roadSpeed', type: 'float', value: traffic.roadSpeed },
    { name: 'laneNear', type: 'string', value: keysText(traffic.lanes[0]) },
    { name: 'laneFar', type: 'string', value: keysText(traffic.lanes[1]) },
    {
      name: 'route', type: 'string',
      value: traffic.route.map((s) => `${tags[s.vehicle]}${s.deck === undefined ? '' : `.${s.deck}`}${s.jump ? `:${s.jump}` : ''}${s.sprint ? '!' : ''}${s.land === undefined ? '' : `@${s.land}`}${s.at === undefined ? '' : `~${s.at}`}`).join(' '),
    },
  );
  const { writeFileSync } = await import('node:fs');
  writeFileSync(fileURLToPath(url), JSON.stringify(map, null, 1) + '\n');
  const fresh = traffic.vehicles.filter((v) => !['fusca', 'fusca-bare', 'kombi', 'kombi+mattress', 'lorry', 'lorry+crate', 'coach', 'motoboy'].includes(v.kind)).length;
  const cars = traffic.vehicles.filter((v) => v.kind !== 'motoboy').length;
  console.log(`${plan.id}: ${laid.seconds.toFixed(1)}s, ${traffic.vehicles.length} vehicles (${Math.round((100 * fresh) / cars)}% new), ${traffic.route.length} jumps, ${level.pickups.length} pickups, ${level.hazards.length} things`);
  console.log('landings: ' + landings.map((t, i) => `${tags[traffic.route[i].vehicle]} ${t.toFixed(1)}`).join(', '));
}

// Can one run of a phase take every pão de queijo in it? The sticker "Café da manhã" asks for that.
//
//   node tools/levels/every-pao.mjs 1-1 [cap]
//   node tools/levels/every-pao.mjs 1-1 kept     the run kept before, measured again (a minute)
//
// The forest, the beach and the road are written as the way through them, and their own bots
// take every pão (tests/every-pao.test.ts). The office and the city have floors and forks, so
// this looks for the run: it sweeps the phase from left to right, trying at every thirtieth of a
// second each thing the three buttons can do, and keeps for every position and movement of his
// body the game that has the most pão there, with the least sprinting and the fewest presses.
// No life may be lost, and he sprints only where a sprint sign asks for it.
//
// What it finds is written as a way (the "130:hop 344:jump" of src/game/wayBot.ts), every
// press moved to the middle of the room it has, and kept in tools/levels/pao-ways.json, where
// the test plays it. It prints the pão that no run reached, and the shortest press of the way.
//
// `cap` is how many games it keeps at one place (1500 if left out). Fewer is faster and may
// miss the run. It takes about a quarter of an hour for a phase.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const id = process.argv[2] ?? '1-1';
const again = process.argv[3] === 'kept';
const cap = Number(process.argv[3] ?? 1500);
const root = fileURLToPath(new URL('../..', import.meta.url));
const kept = new URL('./pao-ways.json', import.meta.url);
const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });

try {
  await server.ssrLoadModule('/src/game/hazards-phase1.ts');
  const { parseTiledLevel } = await server.ssrLoadModule('/src/game/tiled.ts');
  const { WayBot, parseWay } = await server.ssrLoadModule('/src/game/wayBot.ts');
  const { Sim } = await server.ssrLoadModule('/src/game/sim.ts');
  const { TUNING: T } = await server.ssrLoadModule('/src/tuning.ts');
  const level = parseTiledLevel(JSON.parse(readFileSync(new URL(`../../public/assets/levels/${id}.json`, import.meta.url), 'utf8')));
  if (level.traffic || level.way?.length) throw new Error(`${id} is written as its way: its own bot is the proof.`);
  const dt = T.step;
  const EVERY = 4; // steps between two decisions: a thirtieth of a second
  const BIN = 2; // pixels
  const LEVELS = 6; // how many counts of pão share the room when games are dropped
  const ACTS = ['', 'hop', 'jump', 'duck', 'up', 'sprint', 'run'];
  const total = level.pickups.filter((p) => p.kind === 'pao').length;

  // He sprints where the phase asks for it and nowhere else: from a sprint sign to the lift or the
  // turnstile it warns of, or for 400 pixels where it warns of a trench. A run that sprints for no
  // reason has presses far shorter than they need be, because the arcs of pão are laid for a
  // jump at a run.
  const zones = level.scenery
    .filter((s) => s.name === 'sprint-sign')
    .map((s) => {
      const gate = level.hazards.filter((h) => (h.kind === 'elevator' || h.kind === 'turnstile') && h.x > s.x && h.x < s.x + 500).toSorted((a, b) => a.x - b.x)[0];
      return { from: s.x - 40, to: gate ? gate.x + 60 : s.x + 400 };
    });
  const asked = (x) => zones.some((z) => x >= z.from && x < z.to);

  // ---------- the search ----------

  /** A copy to play ahead. What is far behind him is dropped, what is far ahead is shared until it is near. */
  const fork = (s) => {
    const c = Object.create(Sim.prototype);
    Object.assign(c, s);
    const px = s.player.x;
    c.player = { ...s.player };
    c.pickups = [];
    for (const pk of s.pickups) {
      if (pk.def.x < px - 40) continue;
      c.pickups.push(pk.def.x < px + 80 ? { ...pk } : pk);
    }
    c.hazards = [];
    for (const h of s.hazards) {
      if (h.x + h.kind.w < px - 100) continue;
      c.hazards.push(h.x < px + 330 ? { ...h, data: { ...h.data } } : h);
    }
    return c;
  };

  const q = (v, s) => Math.round(v / s);
  const keyOf = (n) => {
    const p = n.sim.player;
    let k = `${q(p.y, 2)}|${q(p.vy, 20)}|${q(p.vx, 10)}|${+p.grounded}${+p.low}${+p.jumping}${+p.fastFall}${+n.duck}${+n.sprint}${p.jumping && p.jumpTime < T.jumpMinTime ? 1 : 0}|${Math.ceil(n.hold / 0.1)}|${Math.ceil(p.slideTime / 0.13)}|${Math.ceil(p.sprintTime / 0.14)}|${Math.ceil(p.slideCarry / 0.17)}|${p.coyote > 0 ? 1 : 0}${p.jumpBuffer > 0 ? 1 : 0}`;
    for (const h of n.sim.hazards) {
      if (h.kind.update && h.awake && h.x > p.x - 60 && h.x < p.x + 260) k += `|${q(h.x - p.x, 4)}:${q(h.data.progress ?? 0, 0.1)}:${+h.spent}`;
    }
    return k;
  };
  /** More pão first, then less of the way at a sprint, then fewer presses: the plainest way of taking them. */
  const better = (a, b) => a.sim.coins !== b.sim.coins ? a.sim.coins > b.sim.coins : a.fast !== b.fast ? a.fast < b.fast : a.presses < b.presses;

  /** One decision played: the press, as the way's own bot would give it, then the steps until the next decision. */
  const play = (n, act) => {
    const c = { sim: fork(n.sim), hold: n.hold, duck: n.duck, sprint: n.sprint, fast: n.fast, since: act === 'sprint' ? n.sim.player.x : n.since, presses: n.presses + (act ? 1 : 0), path: act ? { parent: n.path, act, x: n.sim.player.x } : n.path };
    for (let i = 0; i < EVERY && c.sim.status === 'running'; i++) {
      const first = i === 0;
      c.hold = Math.max(0, c.hold - dt);
      const jumpPressed = first && (act === 'hop' || act === 'jump');
      if (jumpPressed) c.hold = act === 'jump' ? 0.6 : 0;
      if (first && act === 'duck') c.duck = true;
      if (first && act === 'up') c.duck = false;
      if (first && act === 'sprint') c.sprint = true;
      if (first && act === 'run') c.sprint = false;
      if (first && c.sprint) c.fast++;
      c.sim.step({ jumpPressed, jumpHeld: jumpPressed || c.hold > 0, duckPressed: first && act === 'duck', duckHeld: c.duck, sprintPressed: first && act === 'sprint', sprintHeld: c.sprint }, dt);
    }
    return c;
  };

  const start = new Sim(level);
  const lives = start.lives;
  // ---------- the run as a way ----------

  let way = [];
  let found;
  if (again) {
    // The run kept before, measured again: after a change that it should have survived.
    if (!existsSync(kept)) throw new Error('No run is kept yet.');
    way = parseWay(JSON.parse(readFileSync(kept, 'utf8'))[id]?.way ?? '');
  } else {
    const bins = new Map();
    const put = (n) => {
      const b = Math.floor(n.sim.player.x / BIN);
      let m = bins.get(b);
      if (!m) bins.set(b, (m = new Map()));
      const k = keyOf(n);
      const old = m.get(k);
      if (!old || better(n, old)) m.set(k, n);
    };
    put({ sim: start, hold: 0, duck: false, sprint: false, fast: 0, since: 0, presses: 0, path: undefined });
    let best;
    let reached = 0;
    const began = Date.now();
    const last = Math.floor((level.finishX + 60) / BIN);
    for (let b = Math.floor(start.player.x / BIN); b <= last; b++) {
      const m = bins.get(b);
      if (!m) continue;
      const done = new Set();
      for (;;) {
        let todo = [...m.entries()].filter(([k]) => !done.has(k));
        if (todo.length === 0 || done.size >= cap) break;
        if (m.size > cap) {
          // Too many to play them all. Keeping only the ones with the most pão would lose the run:
          // a pão that costs a life a moment later puts the doomed games on top. So the room is
          // shared between the best few counts of pão, and in each count between the calmest
          // games and the ones that began to sprint first, because a closing lift is caught only
          // by one that sprints from its sign on.
          const room = cap - done.size;
          const top = Math.max(...todo.map((e) => e[1].sim.coins));
          const share = Math.ceil(room / LEVELS / 2);
          const chosen = new Set();
          const pick = (order) => {
            const taken = new Map();
            for (const e of todo.toSorted(order)) {
              const c = e[1].sim.coins;
              const n = taken.get(c) ?? 0;
              if (c <= top - LEVELS || n >= share || chosen.has(e)) continue;
              taken.set(c, n + 1);
              chosen.add(e);
            }
          };
          const calm = (x, y) => (better(x[1], y[1]) ? -1 : 1);
          pick(calm);
          pick((x, y) => y[1].sim.coins - x[1].sim.coins || Number(y[1].sprint) - Number(x[1].sprint) || x[1].since - y[1].since);
          todo = [...chosen, ...todo.toSorted(calm).filter((e) => !chosen.has(e))].slice(0, room);
        }
        for (const [k, n] of todo) {
          done.add(k);
          for (const act of ACTS) {
            const here = asked(n.sim.player.x);
            if ((act === 'duck' && n.duck) || (act === 'up' && !n.duck) || (act === 'sprint' && (n.sprint || !here)) || (act === 'run' && !n.sprint) || (act !== 'run' && n.sprint && !here)) continue;
            const c = play(n, act);
            if (c.sim.lives < lives) continue;
            if (c.sim.status === 'clear') {
              if (!best || better(c, best)) best = c;
            } else if (c.sim.status === 'running') put(c);
          }
        }
      }
      bins.delete(b);
      if (m.size) reached = b * BIN;
      if (b % 500 === 0) console.log(`  x ${b * BIN}: ${m.size} games, the best has ${Math.max(...[...m.values()].map((n) => n.sim.coins))} pão (${Math.round((Date.now() - began) / 1000)}s)`);
    }
    if (!best) throw new Error(`${id}: no run got to the end without losing a life. The last of them stopped at x ${reached}.`);

    for (let n = best.path; n; n = n.parent) way.unshift({ x: Math.floor(n.x * 100) / 100, act: n.act });
    found = best.sim.coins;
  }

  /** Plays a way with the way's own bot. `shift` moves one press, as the forest's measure does. */
  const run = (steps, from, shift) => {
    const sim = from ? from.sim.fork() : new Sim({ ...level, way: steps });
    const bot = from ? from.bot.clone() : new WayBot();
    if (shift) bot.shift = shift;
    const starts = from ? undefined : steps.map(() => undefined);
    if (starts) starts[0] = { sim: sim.fork(), bot: bot.clone() };
    const speeds = steps.map(() => T.runSpeed);
    for (let time = 0; time < 300 && sim.status === 'running'; time += dt) {
      const before = bot.index;
      sim.step(bot.decide(sim, dt), dt);
      if (starts) {
        for (let i = before; i < bot.index; i++) speeds[i] = sim.player.vx;
        for (let i = before + 1; i <= bot.index && i < steps.length; i++) starts[i] = { sim: sim.fork(), bot: bot.clone() };
      }
    }
    const pao = sim.pickups.filter((k) => k.def.kind === 'pao');
    return { sim, starts, speeds, taken: pao.filter((k) => k.taken).length, missed: pao.filter((k) => !k.taken), good: sim.status === 'clear' && sim.lives >= lives && pao.every((k) => k.taken) };
  };

  const first = run(way);
  if (first.sim.status !== 'clear' || (found !== undefined && first.taken !== found)) throw new Error(`${id}: the way does not play as it was found (${first.sim.status}, ${first.taken} pão${found === undefined ? '' : ` against ${found}`}).`);
  console.log(`${id}: ${first.taken} of ${total} pão in one run, ${way.length} presses, ${first.sim.time.toFixed(1)}s`);
  if (!first.good) {
    console.log(`  no run reached: ${first.missed.map((k) => `${Math.round(k.def.x)},${Math.round(k.def.y)}`).join(' ')}`);
    process.exitCode = 1;
  } else {
    // How far each press can move and the run still take everything, with the rest as written.
    const REACH = 30;
    const room = (base, i) => {
      const side = (dir) => {
        let good = 0;
        for (let by = 1; by <= REACH; by++) {
          if (!base.starts[i] || !run(way, base.starts[i], { index: i, by: dir * by }).good) break;
          good = by;
        }
        return good;
      };
      return { early: side(-1), late: side(1) };
    };
    // Twice over: every press to the middle of its room, which gives the ones around it more.
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < way.length; i++) {
        const base = run(way);
        const { early, late } = room(base, i);
        const moved = way.map((s, j) => (j === i ? { ...s, x: Math.round((s.x + (late - early) / 2) * 100) / 100 } : s));
        if (late !== early && run(moved).good) way = moved;
      }
    }
    // A hop that could as well be a held jump, or the other way round: whichever leaves more room.
    for (let i = 0; i < way.length; i++) {
      const s = way[i];
      if (s.act !== 'hop' && s.act !== 'jump') continue;
      const base = run(way);
      const now = room(base, i);
      const px = now.early + now.late + 1;
      if (px / Math.max(1, base.speeds[i]) >= 0.2) continue;
      let from = 0;
      let length = 0;
      let streak = 0;
      const other = (by) => way.map((t, j) => (j === i ? { x: Math.round((t.x + by) * 100) / 100, act: s.act === 'hop' ? 'jump' : 'hop' } : t));
      for (let by = -REACH; by <= REACH; by++) {
        streak = run(other(by)).good ? streak + 1 : 0;
        if (streak > length) [length, from] = [streak, by - streak + 1];
      }
      if (length > px) way = other(from + (length - 1) / 2);
    }
    const base = run(way);
    if (!base.good) throw new Error(`${id}: the way broke while its presses were being centred.`);
    const windows = way.map((s, i) => {
      const { early, late } = room(base, i);
      return { ...s, ms: Math.round(((early + late + 1) / Math.max(1, base.speeds[i])) * 1000) };
    });
    const tight = windows.toSorted((a, b) => a.ms - b.ms).slice(0, 8);
    console.log(`  shortest presses: ${tight.map((w) => `${w.act} at ${Math.round(w.x)} (${w.ms} ms)`).join(', ')}`);
    const text = way.map((s) => `${s.x}:${s.act}`).join(' ');
    parseWay(text);
    const all = existsSync(kept) ? JSON.parse(readFileSync(kept, 'utf8')) : {};
    all[id] = { pao: total, shortest: tight[0]?.ms ?? 0, way: text };
    writeFileSync(kept, JSON.stringify(all, null, 1) + '\n');
    console.log(`  kept in tools/levels/pao-ways.json`);
  }
} finally {
  await server.close();
}

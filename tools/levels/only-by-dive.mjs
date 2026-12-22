// Is a prize under a rotten bough really out of reach without breaking the bough?
//
//   node tools/levels/only-by-dive.mjs 3-1 [tries]
//
// For every hibiscus or heart that sits under a rotten bough, this plays the phase's own way
// up to the stretch before the bough and then, from many moments along it, presses at
// random for a few seconds, thousands of times. It reports any try that picked the prize up
// while the bough was still whole. Nothing found is not a proof, but it is a lot of tries.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const id = process.argv[2] ?? '3-1';
const tries = Number(process.argv[3] ?? 400);
const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
let found = 0;
try {
  const { parseTiledLevel } = await server.ssrLoadModule('/src/game/tiled.ts');
  const { WayBot } = await server.ssrLoadModule('/src/game/wayBot.ts');
  const { Sim } = await server.ssrLoadModule('/src/game/sim.ts');
  const { TUNING } = await server.ssrLoadModule('/src/tuning.ts');
  const level = parseTiledLevel(JSON.parse(readFileSync(new URL(`../../public/assets/levels/${id}.json`, import.meta.url), 'utf8')));
  const dt = TUNING.step;
  let seed = 12345;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const hidden = [];
  for (const pk of level.pickups) {
    if (pk.kind === 'pao') continue;
    const bough = level.solids.find((s) => s.rotten && pk.x > s.x && pk.x < s.x + s.w && pk.y > s.y && pk.y < s.y + 40);
    if (bough) hidden.push({ pk, bough });
  }
  if (!hidden.length) console.log(`${id}: no prize under a rotten bough`);

  for (const { pk, bough } of hidden) {
    // The way, played up to the bough: a start every tenth of a second over the last 700 pixels before it.
    const sim = new Sim(level);
    const bot = new WayBot();
    const starts = [];
    for (let n = 0; sim.player.x < bough.x + bough.w && sim.status === 'running' && n < 40000; n++) {
      if (sim.player.x > bough.x - 700 && n % 12 === 0) starts.push(sim.fork());
      sim.step(bot.decide(sim, dt), dt);
    }
    const index = level.pickups.indexOf(pk);
    let runs = 0;
    let dived = 0;
    for (const start of starts) {
      for (let k = 0; k < tries; k++) {
        const s = start.fork();
        let input = { jumpHeld: false, duckHeld: false, sprintHeld: false };
        let left = 0;
        const log = [];
        const path = [];
        runs++;
        for (let n = 0; n < 480 && s.status === 'running'; n++) {
          if (left <= 0) {
            const before = input;
            input = { jumpHeld: random() < 0.45, duckHeld: random() < 0.25, sprintHeld: random() < 0.3 };
            left = 2 + Math.floor(random() * 50);
            log.push(`${Math.round(s.player.x)}:${input.jumpHeld ? 'J' : ''}${input.duckHeld ? 'D' : ''}${input.sprintHeld ? 'S' : ''}`);
            s.step({ ...input, jumpPressed: input.jumpHeld && !before.jumpHeld, duckPressed: input.duckHeld && !before.duckHeld, sprintPressed: input.sprintHeld && !before.sprintHeld }, dt);
          } else {
            s.step({ ...input, jumpPressed: false, duckPressed: false, sprintPressed: false }, dt);
          }
          left--;
          if (process.env.TRACE && n % 6 === 0) path.push(`${Math.round(s.player.x)},${Math.round(204 - s.player.y)}${s.player.grounded ? 'g' : ''}${s.player.fastFall ? 'd' : ''}`);
          const whole = !s.solids.find((b) => b.rotten && b.x === bough.x && b.y === bough.y)?.gone;
          if (s.pickups[index]?.taken && whole) {
            found++;
            if (found <= 5) console.log(`  taken with the bough whole, from ${Math.round(start.player.x)}: ${log.join(' ')}`);
            if (found <= 5 && path.length) console.log(`    ${path.slice(-40).join(' ')}`);
            break;
          }
          if (s.pickups[index]?.taken) dived++;
          if (s.pickups[index]?.taken || s.player.x > bough.x + bough.w + 200) break;
        }
      }
    }
    console.log(`${id}: ${pk.kind} at ${pk.x},${pk.y} under the bough at ${bough.x}: ${runs} tries from ${starts.length} moments, ${dived} got it through the bough, ${found} got it with the bough whole`);
  }
} finally {
  await server.close();
}
if (found) process.exit(1);

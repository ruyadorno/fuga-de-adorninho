// How long a press has over a row of things standing side by side, with nothing else about.
//
//   node tools/levels/row-window.mjs rjump,lounger,chair@34 shop,chair,chair sjump,table-red,chair@46
//
// Each argument is a case: r or s (at a run, at a sprint), hop or jump, then the things from
// left to right. A thing stands against the one before it, or `@n` pixels from the left edge
// of the row. It prints the first and last pixel, counted from that edge, at which the press
// clears the row, and how long that is. The beach phases are written from rows chosen here.
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  await server.ssrLoadModule('/src/game/tiled.ts');
  const { Sim } = await server.ssrLoadModule('/src/game/sim.ts');
  const { TUNING } = await server.ssrLoadModule('/src/tuning.ts');
  const { HAZARD_SIZES } = await server.ssrLoadModule('/src/game/kit.ts');
  const dt = TUNING.step;
  const X0 = 600;
  const cases = process.argv.slice(2);
  for (const c of cases) {
    const [how, ...names] = c.split(',');
    const sprint = how[0] === 's';
    const act = how.slice(1); // hop | jump
    let x = X0;
    const hazards = names.map((nm) => { const [n, at] = nm.split('@'); const hx = at === undefined ? x : X0 + Number(at); const h = { kind: n, x: hx, y: 204 }; x = hx + HAZARD_SIZES[n][0]; return h; });
    const level = { id: 'probe', width: 3000, height: 240, spawn: { x: 48, y: 204 }, solids: [{ name: 'floor', x: -64, y: 204, w: 3200, h: 100 }], hazards, pickups: [], checkpoints: [], finishX: Infinity, parTime: 0, marks: {}, scenery: [], way: [] };
    const ok = [];
    for (let px = X0 - 140; px <= X0 + 10; px++) {
      const s = new Sim(level, { lives: 9 });
      let pressed = false, hold = 0, bad = false;
      for (let t = 0; t < 12 && s.player.x < x + 160 && !bad; t += dt) {
        const press = !pressed && s.player.x >= px;
        if (press) { pressed = true; hold = act === 'jump' ? 0.6 : 0; }
        hold = Math.max(0, hold - dt);
        for (const e of s.step({ jumpPressed: press, jumpHeld: press || hold > 0, duckPressed: false, duckHeld: false, sprintPressed: false, sprintHeld: sprint }, dt)) if (e.type === 'hit') bad = true;
      }
      if (!bad) ok.push(px - X0);
    }
    const speed = sprint ? TUNING.sprintSpeed : TUNING.runSpeed;
    console.log(`${c}: ${x - X0} px wide, works from ${ok[0]} to ${ok[ok.length - 1]} (${ok.length} px, ${Math.round((ok.length / speed) * 1000)} ms)`);
  }
} finally { await server.close(); }

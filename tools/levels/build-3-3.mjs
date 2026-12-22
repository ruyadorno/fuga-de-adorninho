// Scenario 3, Phase 3: the two stretches of the jaguar fight.
//
//   node tools/levels/build-3-3.mjs
//
// The fight has no map: its arena is built by src/game/bossJungle.ts, and its two stretches
// are written as the way through them in src/levels/forestStretches.ts, with the same Trail
// the forest phases use. The fight lays them into the arena as it is played. This prints how
// many pixels early and late each press still works, and fails if one is shorter than the
// fight's limit for that stretch (JAGUAR.stretchWindow in src/tuning.ts).
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { forestStretches } = await server.ssrLoadModule('/src/levels/forestStretches.ts');
  const { trailPieceLevel } = await server.ssrLoadModule('/src/game/trailPiece.ts');
  const { wayWindows } = await server.ssrLoadModule('/src/game/wayBot.ts');
  const { JAGUAR } = await server.ssrLoadModule('/src/tuning.ts');
  forestStretches().forEach((piece, i) => {
    const tight = JAGUAR.stretchWindow[i];
    const level = trailPieceLevel(piece);
    const presses = wayWindows(level).filter((w) => !['up', 'run'].includes(w.step.act));
    const text = (w) => `${w.step.x}:${w.step.act} -${w.early}/+${w.late}=${w.ms}ms`;
    console.log(`  ${presses.map((w) => text(w) + (w.ms < 160 ? ' !' : '')).join('  ')}`);
    const sorted = presses.map((w) => w.ms);
    sorted.sort((a, b) => a - b);
    const water = level.solids.filter((s) => s.name === 'floor').length > 1;
    console.log(`${piece.name}: ${piece.end - 48} px, ${water ? 'over water' : 'on the trail'}, ${presses.length} presses, shortest ${sorted[0]} ms, median ${sorted[Math.floor(sorted.length / 2)]} ms (limit ${tight} ms)`);
    const bad = presses.filter((w) => w.ms < tight);
    if (bad.length) throw new Error(`${piece.name}: shorter than ${tight} ms: ${bad.map(text).join(', ')}`);
  });
} finally {
  await server.close();
}

// Scenario 4, Phase 3: the stretches of the final fight.
//
//   node tools/levels/build-4-3.mjs
//
// The fight has no map: its arena is built by src/game/bossBeach.ts, and its stretches (the
// three of its rounds, then the three short dry ones that come when obstacles repeat) are
// written as the way through them in src/levels/beachStretches.ts, with the same Trail
// the beach phases use. The fight lays them into the arena as it is played. This prints how
// many pixels early and late each press still works, and fails if one is shorter than the
// fight's limit for that stretch (DIGGER.stretchWindow in src/tuning.ts).
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { beachStretches } = await server.ssrLoadModule('/src/levels/beachStretches.ts');
  const { trailPieceLevel } = await server.ssrLoadModule('/src/game/trailPiece.ts');
  const { wayWindows } = await server.ssrLoadModule('/src/game/wayBot.ts');
  const { DIGGER } = await server.ssrLoadModule('/src/tuning.ts');
  beachStretches().forEach((piece, i) => {
    const tight = DIGGER.stretchWindow[i];
    const level = trailPieceLevel(piece);
    const presses = wayWindows(level).filter((w) => !['up', 'run'].includes(w.step.act));
    const text = (w) => `${w.step.x}:${w.step.act} -${w.early}/+${w.late}=${w.ms}ms`;
    console.log(`  ${presses.map((w) => text(w) + (w.ms < 160 ? ' !' : '')).join('  ')}`);
    const sorted = presses.map((w) => w.ms);
    sorted.sort((a, b) => a - b);
    const water = level.solids.filter((s) => s.name === 'floor').length > 1;
    console.log(`${piece.name}: ${piece.end - 48} px, ${water ? 'with gaps' : 'on dry sand'}, ${presses.length} presses, shortest ${sorted[0]} ms, median ${sorted[Math.floor(sorted.length / 2)]} ms (limit ${tight} ms)`);
    const bad = presses.filter((w) => w.ms < tight);
    if (bad.length) throw new Error(`${piece.name}: shorter than ${tight} ms: ${bad.map(text).join(', ')}`);
  });
} finally {
  await server.close();
}

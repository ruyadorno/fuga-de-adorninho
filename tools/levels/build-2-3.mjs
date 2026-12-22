// Scenario 2, Phase 3: the two stretches of the lorry fight.
//
//   node tools/levels/build-2-3.mjs
//
// The fight has no map: its road is the line of coaches built by src/game/bossRoad.ts, and
// its two stretches are pieces of traffic written as the way through them in
// src/levels/roadStretches.ts. The fight puts them where coaches were as it is played. This
// prints where every jump comes down and how many pixels early and late each press still
// works, and fails if one is shorter than the fight's limit (TRUCK.stretchWindow in
// src/tuning.ts).
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] } });
try {
  const { roadStretches } = await server.ssrLoadModule('/src/levels/roadStretches.ts');
  const { roadPieceLevel } = await server.ssrLoadModule('/src/game/roadPiece.ts');
  const { wayWindows } = await server.ssrLoadModule('/src/game/wayBot.ts');
  const { TRUCK } = await server.ssrLoadModule('/src/tuning.ts');
  for (const { piece, landings } of roadStretches()) {
    const tight = TRUCK.stretchWindow;
    console.log(`  ${piece.vehicles.map((v) => `${v.kind}@${v.x}`).join(' ')}${piece.toll ? `  canopy over him at ${piece.toll.x}` : ''}`);
    console.log(`  down on: ${landings.map((l) => `${l.kind} ${l.into}/${l.left}`).join(', ')}`);
    const presses = wayWindows(roadPieceLevel(piece)).filter((w) => !['up', 'run'].includes(w.step.act));
    const text = (w) => `${Math.round(w.step.x)}:${w.step.act} -${w.early}/+${w.late}=${w.ms}ms`;
    console.log(`  ${presses.map((w) => text(w) + (w.ms < tight + 20 ? ' !' : '')).join('  ')}`);
    const sorted = presses.map((w) => w.ms);
    sorted.sort((a, b) => a - b);
    console.log(`${piece.name}: ${piece.length} px, ${piece.vehicles.length} vehicles, ${presses.length} presses, shortest ${sorted[0]} ms, median ${sorted[Math.floor(sorted.length / 2)]} ms (limit ${tight} ms)`);
    const bad = presses.filter((w) => w.ms < tight);
    if (bad.length) throw new Error(`${piece.name}: shorter than ${tight} ms: ${bad.map(text).join(', ')}`);
  }
} finally {
  await server.close();
}

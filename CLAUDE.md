# Adorninho's Escape

Mobile browser runner built with Phaser 4.3, TypeScript 7 and Vite 8. See README.md for commands and layout.

## Rules

- This is Phaser **4**, not 3. Before writing engine code, read the matching guide in `.claude/skills/` (start with `phaser4-core`). Most tutorials online describe Phaser 3 and are wrong in places.
- Intents, not buttons: game code hears `duck`, `sprint` and `jump` from `src/input/`. It never reads a key or a pointer directly.
- Every speed, height and timing window lives in `src/tuning.ts`.
- Logic that can be pure goes in `src/game/` with no Phaser import, and gets a unit test in `tests/`. Tests are lightweight: they catch regressions and do not chase coverage.
- Interface text is English and lives in `src/strings.ts`. Text that belongs to the world inside the play view (signs, shop fronts) stays in Portuguese.
- Any URL in the project points to ruyadorno.com.
- The play view is 240 by 240 game pixels with 16 pixel tiles. Position things in game pixels. The camera zoom handles device resolution (`src/view.ts`).
- On the road (Scenario 2) only the owl, the lapwing and the tyre hurt: about five to a phase, one to a roof, and nothing is thrown at him before the boss. Each road phase has a convoy of lorries in the middle with nothing on it. The jumping is the challenge there.
- In the forest (Scenario 3) the presses are the challenge: a phase is mostly water, written as the way through it (`tools/levels/build-3-*.mjs`), and every press has a measured window that the builder prints. Keep the shortest window at or above the phase's limit (150 ms in 3-1, 110 ms in 3-2) and say what the numbers became when a phase changes. A checkpoint goes on every other island, so two stretches lie between one and the next, and a phase says one thing in words at most (the dive, at a hammock on dry land in 3-1). Each phase hides a hibiscus under a rotten bough that only a dive through it reaches: after changing that stretch, run `node tools/levels/only-by-dive.mjs <phase> 1500` and expect none taken with the bough whole. Only the root, the jararaca, the wasp nest and the hanging snake hurt, at most twelve to a phase, and nothing is thrown, in the fight either. Rebuild the art after a phase changes length.
- A boss fight is rounds of patterns (`FIGHT.rounds`, `src/game/fightScript.ts`): only the opening, the last pattern of a round, can hurt the boss. An attack shows where it will come for at least 0.8 s, in pictures and not in words. A stretch has nothing of the boss in it, is written with the way through it, and keeps every press at or above the fight's limit (180 ms on the street and on the road, printed by `node tools/levels/build-2-3.mjs`; in the forest 150 ms on the river and 130 ms in the chase, printed by `node tools/levels/build-3-3.mjs`). A road stretch is traffic in the coaches' lane with nothing on it; only the toll canopy hurts there, and it comes with the footbridge's warning.
- Before a commit: `npm run lint && npm run typecheck && npm test && npm run build`.

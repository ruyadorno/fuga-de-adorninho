# Adorninho's Escape

A mobile browser runner. Adorninho quits his office job in a big Brazilian city and runs all the way to the beach.

This repository holds the proof of concept: Scenario 1, Phase 1 (office, lobby, street) and a first pass at the helicopter boss.

More at [ruyadorno.com](https://ruyadorno.com).

## Play

The three buttons under the play view are Duck, Sprint and Jump. On a keyboard they are **A**, **S** and **D**.

## Develop

Requires Node 22 or newer (CI uses Node 24).

```sh
npm install
npm run dev        # dev server, also reachable from a phone on the same Wi-Fi
npm test           # unit tests (Vitest)
npm run lint       # oxlint
npm run typecheck  # tsc --noEmit
npm run build      # static build in dist/
```

Every push runs lint, type check, tests and a build. Pushes to the default branch deploy `dist/` to GitHub Pages.

## Stack

- [Phaser 4.3](https://phaser.io) with TypeScript 7 and Vite 8.
- Vitest for lightweight unit tests of the pure logic (player state machine, scoring, input mapping, leaderboard).
- The frame around the play view (leather, displays, buttons) is HTML and CSS. The play view itself is a Phaser canvas of 240 by 240 game pixels, drawn at device resolution with Phaser's smooth pixel art mode.

## Layout

| Path | What lives there |
| --- | --- |
| `src/config.ts` | View and tile sizes |
| `src/tuning.ts` | Every speed, height and timing window. A feel change is a one-line edit here |
| `src/input/` | Intents (duck, sprint, jump) from touch buttons and keys |
| `src/game/` | Pure game logic with no Phaser imports, covered by tests |
| `src/scenes/` | Phaser scenes |
| `src/ui/` | The HTML frame: HUD displays and buttons |
| `public/assets/` | Sprites, backgrounds, levels and audio |
| `tools/` | Scripts that generate art and levels |
| `.claude/skills/` | The Phaser 4 agent guides that ship in the `phaser` npm package |

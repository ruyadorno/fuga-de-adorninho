import { readFileSync } from 'node:fs';
import type { Level } from '../src/game/level';
import type { Sim, SimEvent } from '../src/game/sim';
import { type TiledMap, parseTiledLevel } from '../src/game/tiled';
import { NO_INPUT } from '../src/game/types';
import { TUNING as T } from '../src/tuning';

export function loadLevel(id: string): Level {
  const map = JSON.parse(readFileSync(new URL(`../public/assets/levels/${id}.json`, import.meta.url), 'utf8')) as TiledMap;
  return parseTiledLevel(map);
}

/**
 * Runs from where the sim stands until `untilX`, pressing a full jump each time he
 * passes one of the x positions in `jumps`. Returns everything that happened.
 */
export function scriptedRun(sim: Sim, jumps: number[], untilX: number): SimEvent[] {
  const events: SimEvent[] = [];
  let next = 0;
  let hold = 0;
  for (let time = 0; time < 60 && sim.player.x < untilX && sim.status === 'running'; time += T.step) {
    const pressed = next < jumps.length && sim.player.x >= jumps[next]!;
    if (pressed) {
      next++;
      hold = 0.5;
    }
    hold -= T.step;
    events.push(...sim.step({ ...NO_INPUT, jumpPressed: pressed, jumpHeld: hold > 0 }, T.step));
  }
  return events;
}

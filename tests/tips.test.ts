import { describe, expect, it } from 'vitest';
import { Sim, type SimEvent } from '../src/game/sim';
import { TIPS, TIP_IDS, type TipId, tipLevel } from '../src/game/tips';
import { WayBot } from '../src/game/wayBot';
import { TUNING } from '../src/tuning';

/** Plays a tip the way its screen does, and says what happened and which buttons were pressed. */
function play(id: TipId): { sim: Sim; events: Array<SimEvent['type']>; pressed: Set<string>; seconds: number } {
  const sim = new Sim(tipLevel(TIPS.find((t) => t.id === id)!));
  const bot = new WayBot();
  const events: Array<SimEvent['type']> = [];
  const pressed = new Set<string>();
  let seconds = 0;
  for (; seconds < 30 && sim.status === 'running'; seconds += TUNING.step) {
    const input = bot.decide(sim, TUNING.step);
    if (input.jumpHeld) pressed.add('jump');
    if (input.duckHeld) pressed.add('duck');
    if (input.sprintHeld) pressed.add('sprint');
    for (const e of sim.step(input, TUNING.step)) events.push(e.type);
  }
  return { sim, events, pressed, seconds };
}

describe('the tips of the title', () => {
  it('are one for each id, in order', () => {
    expect(TIPS.map((t) => t.id)).toEqual([...TIP_IDS]);
  });

  it.each(TIP_IDS)('%s is played to its end without a scratch, in a few seconds', (id) => {
    const { sim, events, seconds } = play(id);
    expect(sim.status).toBe('clear');
    expect(events).not.toContain('hit');
    expect(events).not.toContain('fall');
    expect(seconds).toBeGreaterThan(2.5);
    expect(seconds).toBeLessThan(9);
  });

  it('show the move they are about', () => {
    const shows = (id: TipId, buttons: string[], ...happens: Array<SimEvent['type']>): void => {
      const { events, pressed } = play(id);
      expect(pressed, id).toEqual(new Set(buttons));
      for (const e of happens) expect(events, `${id}: ${e}`).toContain(e);
    };
    shows('run', ['sprint']);
    shows('jump', ['jump'], 'jump');
    shows('slide', ['duck'], 'slide');
    shows('long', ['sprint', 'jump'], 'jump');
    shows('fast', ['sprint', 'duck'], 'slide');
    shows('dive', ['jump', 'duck'], 'drop');
    shows('bounce', ['jump', 'duck'], 'spring');
    shows('vine', ['jump'], 'grab', 'release');
    shows('collect', ['jump'], 'pickup', 'extraLife', 'bounce');
  });

  it('collect shows every prize there is, and all of them are taken', () => {
    const { sim } = play('collect');
    expect(new Set(sim.pickups.map((p) => p.def.kind))).toEqual(new Set(['pao', 'hibiscus', 'life']));
    expect(sim.hibiscusTotal).toBe(3);
    expect(sim.pickups.every((p) => p.taken)).toBe(true);
  });
});

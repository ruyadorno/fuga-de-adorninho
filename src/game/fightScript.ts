import { TALK } from '../tuning';

/**
 * The order of a boss fight, shared by the three bosses. A fight is rounds, and a round is
 * patterns played one after the other. The last pattern of every round is the opening: the
 * only one in which the boss can be hit. What comes before it is an attack to live through,
 * a stretch of level to cross, or both.
 *
 * The script only keeps the place. Each fight plays the patterns in its own way, and tells
 * the script what happened: a pattern got through, the opening hit or missed, a fall.
 *
 * A fight may begin with a talk (src/game/talk.ts). While it lasts the fight is `talking`: the
 * boss comes in and keeps his place, and the first pattern waits for the last word (`listening`).
 */
export type PatternKind = 'attack' | 'stretch' | 'opening';

export interface Pattern {
  kind: PatternKind;
  /** Which form of it: 0 the one that teaches (or the first stretch), 1 the hard one (or the second). For an opening, the round. */
  form: number;
}

export type Rounds = ReadonlyArray<ReadonlyArray<Pattern>>;

export class FightScript {
  /** The round being played, from 0. */
  round = 0;
  /** The pattern of the round being played, from 0. */
  step = 0;

  constructor(private readonly rounds: Rounds) {
    for (const round of rounds) {
      const last = round[round.length - 1];
      if (!last || last.kind !== 'opening' || round.slice(0, -1).some((p) => p.kind === 'opening')) throw new Error('Every round of a fight ends with its one opening');
    }
  }

  /** True once the last opening has hit. */
  get over(): boolean {
    return this.round >= this.rounds.length;
  }

  /** The pattern to play now. Once the fight is over it stays on the last opening. */
  get pattern(): Pattern {
    const round = this.rounds[Math.min(this.round, this.rounds.length - 1)]!;
    return round[Math.min(this.step, round.length - 1)]!;
  }

  /** An attack or a stretch has been got through: on to the next pattern of the round. */
  next(): Pattern {
    if (!this.over && this.pattern.kind !== 'opening') this.step++;
    return this.pattern;
  }

  /** The opening hit: on to the next round. */
  hit(): Pattern {
    if (!this.over && this.pattern.kind === 'opening') {
      this.round++;
      this.step = 0;
    }
    return this.pattern;
  }

  /** The opening was missed: the opening again, not what came before it. (The final fight plays the round again instead: `fall`.) */
  miss(): Pattern {
    return this.pattern;
  }

  /** A fall: the round again from its first pattern. The final fight sets `round` back to its phase's first before it. */
  fall(): Pattern {
    if (!this.over) this.step = 0;
    return this.pattern;
  }
}

/**
 * A step of a fight's intro while he and the boss are still talking: gives back the seconds the
 * intro has left, which never run out before the talk does (the fight begins a beat after the last
 * word). The phase's clock gets the step back too: nobody pays in time bonus for listening.
 */
export function listening(sim: { time: number }, timer: number, dt: number): number {
  sim.time -= dt;
  return Math.max(timer, TALK.beat);
}

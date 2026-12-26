import { BEACH_BOSS_PHASE, BOSS_PHASE, JUNGLE_BOSS_PHASE, ROAD_BOSS_PHASE } from '../levels/phases';
import { TALK } from '../tuning';

/**
 * The talk before a boss fight: the boss and Adorninho say a few things to each other, a message
 * at a time, and then the fight begins. The boss speaks first and they take turns.
 *
 * The words are `STR.talk` (src/strings/), a list of messages for each fight. A message is typed
 * out letter by letter. A press shows the rest of it at once, and the next press goes on to the
 * next message; left alone, a message stays long enough to be read and then goes on by itself.
 * Another button ends the talk there and then.
 *
 * Nothing here draws or sounds: `step` says what happened, and the box (src/views/talkBox.ts) shows it.
 */
export type Speaker = 'boss' | 'hero';

/** The fights that begin with a talk, by the place each is fought in. */
export const TALKS = ['city', 'road', 'jungle', 'beach'] as const;
export type TalkId = (typeof TALKS)[number];

const OF: Readonly<Record<string, TalkId>> = { [BOSS_PHASE]: 'city', [ROAD_BOSS_PHASE]: 'road', [JUNGLE_BOSS_PHASE]: 'jungle', [BEACH_BOSS_PHASE]: 'beach' };

/** Which talk a phase begins with: the fight of each scenario has its own, and no other phase has one. */
export function talkOf(levelId: string): TalkId | undefined {
  return OF[levelId];
}

/** Who says message `index` of a talk. */
export function speakerOf(index: number): Speaker {
  return index % 2 === 0 ? 'boss' : 'hero';
}

/** How long a message stays once it is typed, if nobody presses anything. */
export function restOf(message: string): number {
  return TALK.rest + TALK.restPerLetter * message.replace(/\s/g, '').length;
}

/** What a step of a talk did: typed letters of the message, went on to the next one, or ended. */
export type TalkEvent = 'letter' | 'message' | 'end';

export class Talk {
  /** The message being said, from 0. */
  index = 0;
  /** How many letters of it are there so far. */
  typed = 0;
  /** True once the last message has been left. */
  done = false;
  /** Seconds the message has been there, whole. */
  private rested = 0;

  constructor(readonly messages: readonly string[]) {
    if (messages.length === 0) this.done = true;
  }

  get message(): string {
    return this.messages[Math.min(this.index, this.messages.length - 1)] ?? '';
  }

  get speaker(): Speaker {
    return speakerOf(this.index);
  }

  /** As much of the message as has been typed. */
  get shown(): string {
    return this.message.slice(0, Math.floor(this.typed));
  }

  /** True while letters are still coming. */
  get typing(): boolean {
    return !this.done && this.typed < this.message.length;
  }

  /** One frame of it. `next` is a press to go on, `skip` a press to end the talk. */
  step(dt: number, next = false, skip = false): TalkEvent[] {
    if (this.done) return [];
    if (skip) {
      this.done = true;
      return ['end'];
    }
    const message = this.message;
    if (this.typing) {
      const before = Math.floor(this.typed);
      this.typed = next ? message.length : Math.min(message.length, this.typed + dt * TALK.letters);
      return Math.floor(this.typed) === before ? [] : ['letter'];
    }
    this.rested += dt;
    if (!next && this.rested < restOf(message)) return [];
    this.index++;
    this.typed = 0;
    this.rested = 0;
    if (this.index < this.messages.length) return ['message'];
    this.done = true;
    return ['end'];
  }
}

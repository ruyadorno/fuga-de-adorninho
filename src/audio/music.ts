import { audio } from './engine';
import type { NoteEvent, Song } from './notes';
import { Voices } from './voices';

/**
 * Plays a Song on the voices of `voices.ts`. Notes are scheduled a little ahead of time
 * on the audio clock, so the beat stays steady whatever the frame rate does.
 */
const LOOKAHEAD = 0.2; // seconds scheduled ahead
const TICK = 50; // ms between scheduling passes

class MusicPlayer {
  private song?: Song;
  private byStep: NoteEvent[][] = [];
  private step = 0;
  private nextTime = 0;
  private timer?: number;
  private voices?: Voices;
  private voicesOf?: AudioContext;

  get playing(): string | undefined {
    return this.timer === undefined ? undefined : this.song?.name;
  }

  /** Starts a song from the top, or carries on if it is already playing. */
  play(song: Song): void {
    if (!audio.ready || this.playing === song.name) return;
    this.stop();
    this.song = song;
    this.byStep = Array.from({ length: song.steps }, () => []);
    for (const e of song.events) this.byStep[e.step % song.steps]!.push(e);
    this.step = 0;
    this.tune(audio.ctx!);
    this.nextTime = audio.ctx!.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), TICK);
  }

  stop(): void {
    if (this.timer !== undefined) window.clearInterval(this.timer);
    this.timer = undefined;
  }

  /** The instruments belong to a context, and the engine can replace a context that got stuck. True when they are new. */
  private tune(ctx: AudioContext): boolean {
    if (this.voices && this.voicesOf === ctx) return false;
    this.voices = new Voices(ctx, audio.musicBus!, audio.noiseBuffer());
    this.voicesOf = ctx;
    return true;
  }

  private schedule(): void {
    const ctx = audio.ctx;
    const song = this.song;
    if (!ctx || !song || ctx.state !== 'running') return;
    if (this.tune(ctx)) this.nextTime = ctx.currentTime + 0.05;
    const stepDur = 60 / song.bpm / 4;
    // After a long stall (a hidden tab), pick the beat up from now instead of catching up.
    if (this.nextTime < ctx.currentTime - 0.3) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + LOOKAHEAD) {
      for (const e of this.byStep[this.step]!) this.voices!.play(e, this.nextTime, stepDur);
      this.step = (this.step + 1) % song.steps;
      this.nextTime += stepDur;
    }
  }
}

export const music = new MusicPlayer();

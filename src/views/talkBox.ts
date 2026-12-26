import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { VIEW } from '../config';
import { type Speaker, Talk, type TalkId } from '../game/talk';
import { STR } from '../strings';
import { TALK } from '../tuning';
import { INK, Layer } from './ui';

/** The portraits (tools/art/portraits.py): small squares `side` pixels wide with a face filling each, two to a face, the mouth open and then shut. */
export const PORTRAITS = { key: 'portraits', file: 'sprites/portraits.png', side: 20 } as const;

/** The first frame of each face on the sheet, and the frame it rests on when nobody is typing its words. */
const FACES: Readonly<Record<'hero' | TalkId, { at: number; rest: number }>> = {
  hero: { at: 0, rest: 1 },
  city: { at: 2, rest: 1 },
  road: { at: 4, rest: 1 },
  // On the jaguar he cannot stop grinning.
  jungle: { at: 6, rest: 0 },
  beach: { at: 8, rest: 1 },
};

// The band is the top hint's, taller: a face at the speaker's end of it, and his words beside it.
const BAND = { y: 3, h: 46, alpha: 0.84 };
/** From the side of the view to a face, and to the words where they begin at the side. */
const EDGE = 6;
const MARGIN = 6;
const FACE_Y = BAND.y + (BAND.h - PORTRAITS.side) / 2;
const GAP = 6;
const NAME_Y = BAND.y + 4;
const TEXT_Y = BAND.y + 15;
/** The words' room: from the face to the other end of the band. */
export const TALK_ROOM = VIEW - EDGE - PORTRAITS.side - GAP - MARGIN;
const NAME_TINT: Readonly<Record<Speaker, number>> = { hero: 0x8fd8ff, boss: 0xff8a7a };

/**
 * The talk before a boss fight, as a box at the top of the view: a dark band like the one a
 * hint stands on, the face of whoever is speaking at his end of it (Adorninho on the left, the
 * boss on the right, as they are in the view) and his words typed out beside it. Along the
 * bottom, the buttons that go on and that skip it.
 */
export class TalkBox {
  readonly talk: Talk;
  private ui: Layer;
  private faces: Record<Speaker, Phaser.GameObjects.Image>;
  private frames: Record<Speaker, Phaser.GameObjects.Rectangle>;
  private name: Phaser.GameObjects.BitmapText;
  private words: Phaser.GameObjects.BitmapText;
  private more: Phaser.GameObjects.Triangle;
  private clock = 0;
  private letters = 0;

  constructor(
    scene: Phaser.Scene,
    private id: TalkId,
  ) {
    this.talk = new Talk(STR.talk[id]);
    const ui = new Layer(scene, 47);
    this.ui = ui;
    ui.add(scene.add.rectangle(0, BAND.y, VIEW, BAND.h, INK.dark, BAND.alpha).setOrigin(0, 0), 46.5);
    const face = (x: number, frame: number): Phaser.GameObjects.Image => ui.add(scene.add.image(x, FACE_Y, PORTRAITS.key, frame).setOrigin(0, 0));
    const frame = (x: number, tint: number): Phaser.GameObjects.Rectangle =>
      ui.add(scene.add.rectangle(x - 1, FACE_Y - 1, PORTRAITS.side + 2, PORTRAITS.side + 2).setOrigin(0, 0).setStrokeStyle(1, tint, 1), 47.1);
    const right = VIEW - EDGE - PORTRAITS.side;
    this.faces = { hero: face(EDGE, FACES.hero.rest), boss: face(right, FACES[id].at + FACES[id].rest) };
    this.frames = { hero: frame(EDGE, NAME_TINT.hero), boss: frame(right, NAME_TINT.boss) };
    this.name = ui.text(0, NAME_Y, '', INK.white, 'tiny', 0);
    this.words = ui.add(scene.add.bitmapText(0, TEXT_Y, 'arcade', '').setTint(INK.yellow).setLineSpacing(3));
    this.more = ui.add(scene.add.triangle(0, BAND.y + BAND.h - 6, 0, 0, 6, 0, 3, 4, INK.white).setOrigin(0, 0));
    ui.legend([
      { intents: ['duck'], text: STR.story.skip },
      { intents: ['sprint', 'jump'], text: STR.story.next },
    ]);
    this.say();
  }

  /** Lays the box out for whoever speaks now: his face at his end, his name and his words beside it. */
  private say(): void {
    const who = this.talk.speaker;
    const x = who === 'hero' ? EDGE + PORTRAITS.side + GAP : MARGIN;
    for (const s of ['hero', 'boss'] as const) {
      this.faces[s].setVisible(s === who);
      this.frames[s].setVisible(s === who);
    }
    this.ui.setX(this.name, x);
    this.ui.setX(this.words, x);
    this.ui.setX(this.more, x + TALK_ROOM - 6);
    this.name.setText(who === 'hero' ? STR.talk.hero : STR.boss.name).setTint(NAME_TINT[who]);
    this.words.setText('');
    this.letters = 0;
  }

  /** Takes the box away. */
  close(): void {
    this.ui.destroy();
  }

  /** One frame. `next` is a press to go on and `skip` a press to end it. True once the talk is over. */
  update(dt: number, next: boolean, skip: boolean): boolean {
    const talk = this.talk;
    if (talk.done) return true;
    this.clock += dt;
    for (const e of talk.step(dt, next, skip)) {
      if (e === 'end') {
        sfx('confirm');
        return true;
      }
      if (e === 'message') this.say();
      // A blip for every few letters, in the voice of whoever says them.
      else if (Math.floor(talk.typed / 3) !== Math.floor(this.letters / 3)) sfx(talk.speaker === 'hero' ? 'say' : 'bark');
    }
    this.letters = talk.typed;
    const who = talk.speaker;
    const face = who === 'hero' ? FACES.hero : FACES[this.id];
    const open = Math.floor(this.clock * TALK.mouth * 2) % 2;
    this.faces[who].setFrame(face.at + (talk.typing ? open : face.rest));
    this.words.setText(talk.shown);
    // Once the message is all there, a small arrow blinks under it: there is more.
    this.more.setVisible(!talk.typing && Math.floor(this.clock * 4) % 2 === 0);
    return false;
  }

  /** Keeps the box where it is in the view as the camera moves. */
  follow(camX: number): void {
    this.ui.follow(camX);
  }
}

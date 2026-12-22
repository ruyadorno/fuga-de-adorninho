import Phaser from 'phaser';
import { type PlayerState, type Pose, poseOf } from '../game/player';

export type Outfit = 'office' | 'aloha';

interface FrameTag {
  name: string;
  from: number;
  to: number;
}

const SHEET = 'adorninho';
/** The ground line sits on this row of the 64 pixel frame (see tools/art/adorninho.py). */
const FEET = 61 / 64;

const LOOPS: Readonly<Record<string, { rate: number; repeat: number; skip?: number }>> = {
  idle: { rate: 4.5, repeat: -1 },
  run: { rate: 14, repeat: -1 },
  sprint: { rate: 19, repeat: -1 },
  land: { rate: 15, repeat: 0 },
  slide: { rate: 11, repeat: -1, skip: 1 }, // frame 0 is the drop into the slide
  hit: { rate: 7, repeat: 0 },
  celebrate: { rate: 10, repeat: -1 },
};

/** Builds the animations from the tags in the Aseprite JSON. Safe to call more than once. */
export function createAdorninhoAnims(scene: Phaser.Scene): void {
  if (scene.anims.exists('office-run')) return;
  for (const tag of tagsOf(scene)) {
    const [outfit, name] = tag.name.includes('-') ? (tag.name.split('-') as [string, string]) : ['', tag.name];
    if (name === 'rip') {
      scene.anims.create({ key: 'rip', frames: frameRange(tag.from, tag.to), frameRate: 6.5, repeat: 0 });
      continue;
    }
    const loop = LOOPS[name];
    if (!loop) continue; // jump frames are picked by hand from the fall speed
    scene.anims.create({
      key: `${outfit}-${name}`,
      frames: frameRange(tag.from + (loop.skip ?? 0), tag.to),
      frameRate: loop.rate,
      repeat: loop.repeat,
    });
  }
}

function tagsOf(scene: Phaser.Scene): FrameTag[] {
  return (scene.cache.json.get(SHEET) as { meta: { frameTags: FrameTag[] } }).meta.frameTags;
}

function frameRange(from: number, to: number): Phaser.Types.Animations.AnimationFrame[] {
  const out: Phaser.Types.Animations.AnimationFrame[] = [];
  for (let i = from; i <= to; i++) out.push({ key: SHEET, frame: String(i) });
  return out;
}

/** Adorninho on screen: picks the animation for what the player model is doing. */
export class PlayerView {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly tags = new Map<string, FrameTag>();
  private outfit: Outfit;
  private lastPose: Pose | '' = '';
  private landLock = 0;
  private slideIn = 0;
  /** On a vine: true once he is past the bottom of the swing, and his legs go forward. */
  swingForward = false;

  constructor(scene: Phaser.Scene, outfit: Outfit) {
    createAdorninhoAnims(scene);
    for (const t of tagsOf(scene)) this.tags.set(t.name, t);
    this.outfit = outfit;
    this.shadow = scene.add.ellipse(0, 0, 26, 6, 0x000000, 0.28).setDepth(9);
    this.sprite = scene.add.sprite(0, 0, SHEET, '0').setOrigin(0.5, FEET).setDepth(10);
  }

  get outfitName(): Outfit {
    return this.outfit;
  }

  setOutfit(outfit: Outfit): void {
    this.outfit = outfit;
    this.lastPose = '';
  }

  /** Call when he touches down, to play the short landing squash. */
  landed(): void {
    this.landLock = 0.12;
    this.sprite.play(`${this.outfit}-land`);
  }

  /** Plays a one-off animation (rip, celebrate, idle) outside normal play. */
  act(key: 'rip' | 'celebrate' | 'idle', onDone?: () => void): void {
    const full = key === 'rip' ? 'rip' : `${this.outfit}-${key}`;
    this.lastPose = '';
    this.sprite.play(full);
    if (onDone) this.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, onDone);
  }

  /** Draws him at (x, y) for the given state. groundY is the floor under him, for the shadow. */
  sync(p: PlayerState, x: number, y: number, groundY: number | undefined, dt: number): void {
    this.sprite.setPosition(x, y);
    const blink = p.invulnerable > 0 && Math.floor(p.invulnerable * 14) % 2 === 0;
    this.sprite.setAlpha(blink ? 0.35 : 1);

    if (groundY === undefined || groundY < y - 1) {
      this.shadow.setVisible(false);
    } else {
      const height = Math.min(1, (groundY - y) / 70);
      this.shadow.setVisible(true).setPosition(x - 1, groundY + 1).setScale(1 - height * 0.5, 1 - height * 0.4).setAlpha(0.28 - height * 0.14);
    }

    const pose = poseOf(p);
    this.landLock = Math.max(0, this.landLock - dt);
    this.slideIn = Math.max(0, this.slideIn - dt);

    if (pose === 'dive') {
      this.still(`${this.outfit}-dive`, 0);
    } else if (pose === 'swing') {
      this.still(`${this.outfit}-swing`, this.swingForward ? 1 : 0);
    } else if (pose === 'jump' || pose === 'fall') {
      const i = p.vy < -170 ? 0 : p.vy < -60 ? 1 : p.vy < 80 ? 2 : 3;
      this.still(`${this.outfit}-jump`, i);
    } else if (pose === 'slide' || pose === 'low') {
      if (this.lastPose !== 'slide' && this.lastPose !== 'low') this.slideIn = 0.07;
      if (this.slideIn > 0) this.still(`${this.outfit}-slide`, 0);
      else this.loop(`${this.outfit}-slide`);
    } else if (pose === 'hit') {
      this.still(`${this.outfit}-hit`, p.stun > 0.1 ? 0 : 1);
    } else if (this.landLock <= 0) {
      this.loop(`${this.outfit}-${pose}`);
    }
    this.lastPose = pose;
  }

  /** Puts him somewhere without changing what he is doing: riding a roof while he celebrates. */
  moveTo(x: number, y: number): void {
    this.sprite.setPosition(x, y);
    this.shadow.setPosition(x - 1, y + 1);
  }

  /** What he is drawn in front of. His shadow stays just under him. */
  setDepth(depth: number): void {
    this.sprite.setDepth(depth);
    this.shadow.setDepth(depth - 0.05);
  }

  /** The colour of the light on him. White is daylight. */
  setLight(colour: number): void {
    this.sprite.setTint(colour);
  }

  setVisible(v: boolean): void {
    this.sprite.setVisible(v);
    if (!v) this.shadow.setVisible(false);
  }

  /** Fades him out and in, as when he steps into the lift. */
  setAlpha(alpha: number): void {
    this.sprite.setAlpha(alpha);
    this.shadow.setVisible(alpha > 0.5);
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }

  private loop(key: string): void {
    if (this.sprite.anims.currentAnim?.key !== key || !this.sprite.anims.isPlaying) this.sprite.play(key);
  }

  private still(tag: string, index: number): void {
    const t = this.tags.get(tag);
    if (!t) return;
    this.sprite.anims.stop();
    this.sprite.setFrame(String(Math.min(t.to, t.from + index)));
  }
}

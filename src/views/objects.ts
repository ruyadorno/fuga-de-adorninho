import type Phaser from 'phaser';
import type { Hazard } from '../game/hazards';
import type { SceneryDef } from '../game/level';
import type { Solid } from '../game/types';
import { STR } from '../strings';
import { clawView, thrownView } from './boss';
import { type View, greyBoxHazard } from './greybox';
import anchors from './objects.json';

/** Where each picture sits relative to its anchor, and its size: [dx, dy, width, height]. */
const ANCHORS = anchors as unknown as Record<string, [number, number, number, number]>;

/** Drawing order, back to front. Adorninho is at 10. */
export const DEPTH = { back: 6, shadow: 6.5, behind: 7, thing: 8, pickup: 9, hero: 10, front: 12 } as const;

/**
 * Where the sprint sign's word goes on its picture (`sprint_sign` in tools/art/objects.py): the
 * room it has left of the arrows, how far down the letters begin, and their colour.
 */
export const SPRINT_SIGN = { left: 4, room: 29, top: 2, ink: 0xffbe3c } as const;

export function hasPicture(name: string): boolean {
  return name in ANCHORS;
}

/** Adds a picture from the atlas with its anchor at (ax, ay). */
export function place(scene: Phaser.Scene, name: string, ax: number, ay: number, depth: number = DEPTH.thing): Phaser.GameObjects.Image {
  const [dx, dy] = ANCHORS[name]!;
  return scene.add.image(ax + dx, ay + dy, 'objects', name).setOrigin(0, 0).setDepth(depth);
}

function shadow(scene: Phaser.Scene, h: Hazard): Phaser.GameObjects.Ellipse {
  return scene.add.ellipse(h.x + h.kind.w / 2, h.y + 1, h.kind.w + 4, 5, 0x1a0e1e, 0.3).setDepth(DEPTH.shadow);
}

/** Things fixed in place that need nothing each frame. */
function fixed(scene: Phaser.Scene, h: Hazard, name: string, depth: number = DEPTH.thing): View {
  const img = place(scene, name, h.x, h.y, depth);
  return { sync() {}, destroy: () => img.destroy() };
}

const seconds = (scene: Phaser.Scene): number => scene.time.now / 1000;

/** Things that just stand there, or roll along as they are. */
function plain(scene: Phaser.Scene, h: Hazard, name: string, depth: number = DEPTH.thing, wobble = 0): View {
  const [dx, dy, w, hgt] = ANCHORS[name]!;
  // Anchored at the middle of its base, so a wobble rocks it on the floor.
  const img = scene.add.image(0, 0, 'objects', name).setOrigin(0.5, 1).setDepth(depth);
  const sh = shadow(scene, h);
  const phase = h.def.x * 0.13;
  return {
    sync() {
      img.setPosition(h.x + dx + w / 2, h.y + dy + hgt);
      sh.setPosition(h.x + h.kind.w / 2, h.y + 1);
      if (wobble) img.rotation = Math.sin(seconds(scene) * 9 + phase) * wobble;
    },
    destroy() {
      img.destroy();
      sh.destroy();
    },
  };
}

/** Things that hang from the ceiling and sway a little. */
function hanging(scene: Phaser.Scene, h: Hazard, name: string, glow?: string): View {
  const [dx, dy, w] = ANCHORS[name]!;
  const img = scene.add.image(h.x + dx + w / 2, h.y + dy, 'objects', name).setOrigin(0.5, 0).setDepth(DEPTH.thing);
  const light = glow ? place(scene, glow, h.x, h.y, DEPTH.front).setAlpha(0.8) : undefined;
  const phase = h.def.x * 0.07;
  return {
    sync() {
      img.rotation = Math.sin(seconds(scene) * 1.7 + phase) * 0.012;
    },
    destroy() {
      img.destroy();
      light?.destroy();
    },
  };
}

/** The copier stands back from the lane and fires paper across it at head height. */
function printer(scene: Phaser.Scene, h: Hazard): View {
  const body = place(scene, 'printer', h.x, h.y, DEPTH.behind);
  const sheets = [0, 1, 2, 3].map((k) => scene.add.image(0, 0, 'objects', `paper-${k % 2}`).setDepth(DEPTH.thing));
  return {
    sync() {
      const t = seconds(scene);
      sheets.forEach((s, k) => {
        const u = (t * 1.5 + k / sheets.length) % 1; // 0 at the slot, 1 at the far end
        s.setPosition(h.x + 46 - u * 44, h.y - 36 + Math.sin(u * 9 + k * 2) * 5);
        s.setFrame(`paper-${(Math.floor(t * 10) + k) % 2}`);
        s.setAlpha(u > 0.85 ? (1 - u) / 0.15 : 1);
      });
    },
    destroy() {
      body.destroy();
      for (const s of sheets) s.destroy();
    },
  };
}

/** A few frames played in a loop, for things that walk toward him. */
function walker(scene: Phaser.Scene, h: Hazard, name: string, fps: number, depth: number, flip: boolean, shadowDx = 0, shadowDy = 0): View {
  const img = place(scene, `${name}-0`, h.x, h.y, depth).setFlipX(flip);
  const [dx, dy] = ANCHORS[`${name}-0`]!;
  const sh = shadow(scene, h);
  return {
    sync() {
      img.setPosition(h.x + dx, h.y + dy);
      img.setFrame(`${name}-${Math.floor(seconds(scene) * fps) % 4}`);
      sh.setPosition(h.x + h.kind.w / 2 + shadowDx, h.y + 1 + shadowDy);
    },
    destroy() {
      img.destroy();
      sh.destroy();
    },
  };
}

/** A ball: two pictures and quarter turns make it roll. */
function roller(scene: Phaser.Scene, h: Hazard): View {
  const r = h.kind.w / 2;
  const img = scene.add.image(0, 0, 'objects', 'bola-0').setDepth(DEPTH.thing);
  const sh = shadow(scene, h);
  return {
    sync() {
      const step = Math.floor(seconds(scene) * 10);
      img.setFrame(`bola-${step % 2}`).setAngle(-90 * (Math.floor(step / 2) % 4));
      img.setPosition(h.x + r, h.y - r - Math.abs(Math.sin(seconds(scene) * 7 + h.def.x)) * 2);
      sh.setPosition(h.x + r, h.y + 1);
    },
    destroy() {
      img.destroy();
      sh.destroy();
    },
  };
}

/** The lift: two doors sliding shut over a lit cab, set in its own piece of wall. */
export class LiftView implements View {
  private cab: Phaser.GameObjects.Image;
  private wall: Phaser.GameObjects.Image;
  private left: Phaser.GameObjects.Image;
  private right: Phaser.GameObjects.Image;
  private sign: Phaser.GameObjects.BitmapText;
  /** Set by the scene during the ride to take the doors over. 0 is open, 1 is shut. */
  doors?: number;

  constructor(
    scene: Phaser.Scene,
    private h: Hazard,
  ) {
    this.cab = place(scene, 'elevator-cab', h.x, h.y, DEPTH.back);
    this.left = place(scene, 'elevator-door', h.x, h.y, DEPTH.back + 0.1);
    this.right = place(scene, 'elevator-door', h.x, h.y, DEPTH.back + 0.1);
    this.wall = place(scene, 'elevator-wall', h.x, h.y, DEPTH.back + 0.2);
    this.sign = scene.add
      .bitmapText(h.x + 20, h.y - 98, 'tiny', '12')
      .setOrigin(0.5, 0.5)
      .setTint(0xffb43c)
      .setDepth(DEPTH.back + 0.3);
  }

  setFloor(text: string): void {
    this.sign.setText(text);
  }

  sync(): void {
    const p = this.doors ?? this.h.data.progress ?? 0;
    const half = this.h.kind.w / 2;
    const shown = Math.max(0.001, half * p);
    const top = this.h.y - 80;
    // Each door shows only the part that has come out of the wall.
    this.left.setPosition(this.h.x - (half - shown), top).setCrop(half - shown, 0, shown, 72);
    this.right.setPosition(this.h.x + half * 2 - shown, top).setCrop(0, 0, shown, 72);
    this.left.setVisible(p > 0.01);
    this.right.setVisible(p > 0.01);
  }

  destroy(): void {
    for (const o of [this.cab, this.wall, this.left, this.right, this.sign]) o.destroy();
  }
}

/** A security shutter that drops out of its housing. Seen edge on. */
function shutterGate(scene: Phaser.Scene, h: Hazard): View {
  const sill = place(scene, 'gate-sill', h.x, h.y, DEPTH.back);
  const slab = place(scene, 'gate-shutter', h.x, h.y, DEPTH.thing);
  const post = place(scene, 'gate-post', h.x, h.y, DEPTH.thing + 0.1);
  const lamp = scene.add.rectangle(h.x + 8, h.y - 73.5, 5, 5, 0x3ddc6a).setDepth(DEPTH.thing + 0.2);
  const [, dy] = ANCHORS['gate-shutter']!;
  return {
    sync() {
      const p = h.data.progress ?? 0;
      slab.y = h.y + dy - h.kind.h * (1 - p);
      const blink = Math.floor(seconds(scene) * 8) % 2 === 0;
      lamp.setFillStyle(p <= 0 ? 0x3ddc6a : p >= 1 ? 0xff3b3b : blink ? 0xffc81a : 0x7a5a00);
    },
    destroy() {
      for (const o of [sill, slab, post, lamp]) o.destroy();
    },
  };
}

/** Picks the picture for an obstacle. Kinds without art fall back to the grey box. */
export function hazardView(scene: Phaser.Scene, h: Hazard): View {
  switch (h.kind.name) {
    case 'lamp':
      return hanging(scene, h, 'lamp', 'lamp-glow');
    case 'cabinet':
      return hanging(scene, h, 'cabinet');
    case 'sign-board':
      return fixed(scene, h, 'sign-board');
    case 'printer':
      return printer(scene, h);
    case 'rolling-chair':
      return plain(scene, h, 'rolling-chair', DEPTH.thing, 0.06);
    case 'coworker':
      return plain(scene, h, 'coworker', DEPTH.thing, 0.02);
    case 'coworker-high':
      return walker(scene, h, 'coworker-high', 5, DEPTH.behind, true, 11, -5);
    case 'caramelo':
      return walker(scene, h, 'caramelo', 9, DEPTH.thing, false);
    case 'bola':
      return roller(scene, h);
    case 'shirt-line':
      // Just in front of the stall or the shelter it is strung under.
      return fixed(scene, h, 'shirt-line', DEPTH.behind + 0.1);
    case 'elevator':
      return new LiftView(scene, h);
    case 'turnstile':
      return shutterGate(scene, h);
    case 'dropped-tyre':
    case 'dropped-spanner':
      return thrownView(scene, h);
    case 'claw':
      return clawView(scene, h);
    default:
      return hasPicture(h.kind.name) ? plain(scene, h, h.kind.name) : greyBoxHazard(scene, h);
  }
}

/** Decorations the level places. Names without art are skipped. */
export function sceneryView(scene: Phaser.Scene, s: SceneryDef): void {
  if (!hasPicture(s.name)) return;
  switch (s.name) {
    case 'sprint-sign': {
      // The picture has the arrows and no word: the word is the player's language's, in the room left of the arrows.
      const sign = place(scene, s.name, s.x, s.y, DEPTH.back);
      const word = scene.add.bitmapText(0, sign.y + SPRINT_SIGN.top, 'tiny', STR.game.sprint).setTint(SPRINT_SIGN.ink).setDepth(DEPTH.back + 0.05);
      word.x = sign.x + SPRINT_SIGN.left + Math.floor((SPRINT_SIGN.room - word.width) / 2);
      scene.tweens.add({ targets: [sign, word], alpha: 0.55, duration: 260, yoyo: true, repeat: -1 });
      break;
    }
    case 'exit-sign':
      place(scene, 'exit-glow', s.x, s.y, DEPTH.back).setAlpha(0.7);
      place(scene, s.name, s.x, s.y, DEPTH.back + 0.1);
      break;
    case 'partition':
      place(scene, s.name, s.x, s.y, DEPTH.front);
      break;
    case 'glass-doors':
      place(scene, s.name, s.x, s.y, DEPTH.front);
      scene.add.image(s.x + 4, s.y - 66 - 6, 'objects', 'glass-door').setOrigin(0, 0).setDepth(DEPTH.back);
      scene.add.image(s.x + 2, s.y - 66 + 18, 'objects', 'glass-door').setOrigin(0, 0).setDepth(DEPTH.front);
      break;
    default:
      place(scene, s.name, s.x, s.y, DEPTH.back);
  }
}

/** Blocks and platforms. Returns false when the solid has no picture of its own. */
export function solidView(scene: Phaser.Scene, s: Solid): boolean {
  if (!s.name || !hasPicture(s.name)) return false;
  place(scene, s.name, s.x, s.y, DEPTH.behind);
  return true;
}

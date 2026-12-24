import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Hazard } from '../game/hazards';
import type { SceneryDef } from '../game/level';
import type { Sim } from '../game/sim';
import type { Laid } from '../game/stretch';
import type { Solid } from '../game/types';
import { vineAngle } from '../game/vine';
import { isForest } from '../levels/phases';
import { STR } from '../strings';
import { JUNGLE } from '../tuning';
import type { View } from './greybox';
import ART from './jungle.json';
import { DEPTH } from './objects';
import { Splash } from './splash';

/** Where each picture sits against the thing it shows, and its size: [dx, dy, width, height]. */
const PICTURES = ART.pictures as unknown as Record<string, [number, number, number, number]>;
const ATLAS = 'jungle';

/** A layer of scenery: a strip that repeats (`w`), or a long one in `pieces` laid end to end. */
interface LayerArt {
  name: string;
  y: number;
  factor: number;
  h: number;
  w?: number;
  pieces?: number[];
  front?: boolean;
  /** Shown as strongly as the forest is dark, or dense, where he is. */
  follow?: 'dark' | 'dense';
}
/** A phase's own scenery. `use` borrows a strip of the deep forest. One number of `dark` and `dense` every view's width. */
interface PhaseArt {
  layers: Array<Partial<LayerArt> & { use?: string }>;
  dark: number[];
  dense: number[];
}
const DEEP = ART.layers as LayerArt[];
const PHASES = ART.phases as unknown as Record<string, PhaseArt>;

/** The layers of a phase, back to front. A phase with no scenery of its own is in the deep forest. */
function layersOf(id: string): LayerArt[] {
  const own = PHASES[id];
  if (!own) return DEEP;
  return own.layers.map((l) => (l.use ? { ...DEEP.find((d) => d.name === l.use)!, follow: l.follow } : (l as LayerArt)));
}

const keysOf = (l: LayerArt): string[] => (l.pieces ? l.pieces.map((_, k) => `jungle-${l.name}-${k}`) : [`jungle-${l.name}`]);

/** Every scenery picture of the forest, as painted by tools/art/build_jungle.py. */
export const JUNGLE_LAYER_KEYS: readonly string[] = [...new Set([...DEEP, ...Object.keys(PHASES).flatMap(layersOf)].flatMap(keysOf)), 'jungle-water'];

/** The forest phases are Scenario 3. */
export function isJungle(id: string): boolean {
  return isForest(id);
}

export function hasJunglePicture(name: string): boolean {
  return name in PICTURES || `${name}-0` in PICTURES;
}

/** Nothing of the scenery is drawn above this, and the leaves in front of him start here. */
const BACK_TOP = 5;
const FRONT = DEPTH.front + 2;
/** How far from a river the ground is drawn again in front of him: further than he can drift while he falls. */
const BANK_COVER = 96;

/** Where the word goes on the board of the jaguar's chase (`board` in tools/art/jungle_things.py): how far down, and its ink. */
const BOARD = { top: 3, ink: 0x1c1010 } as const;

function picture(scene: Phaser.Scene, name: string, ax: number, ay: number, depth: number): Phaser.GameObjects.Image {
  const [dx, dy] = PICTURES[name]!;
  return scene.add.image(ax + dx, ay + dy, ATLAS, name).setOrigin(0, 0).setDepth(depth);
}

/** An obstacle of the forest. Returns nothing for a kind the forest has no picture of. */
export function jungleHazardView(scene: Phaser.Scene, h: Hazard): View | undefined {
  const name = h.kind.name;
  const moves = `${name}-0` in PICTURES;
  if (!moves && !(name in PICTURES)) return undefined;
  const first = moves ? `${name}-0` : name;
  const [dx, dy, w, hgt] = PICTURES[first]!;
  const img = picture(scene, first, h.x, h.y, DEPTH.thing);
  const parts: Phaser.GameObjects.GameObject[] = [img];
  if (dy + hgt >= -2) {
    // It stands on the trail: a shadow under it.
    parts.push(scene.add.ellipse(h.x + dx + w / 2, h.y + 1, w + 2, 5, 0x06201c, 0.35).setDepth(DEPTH.shadow));
  } else {
    // It hangs: a thread up into the leaves.
    parts.push(scene.add.rectangle(h.x + dx + w / 2, 0, 1, h.y + dy + 2, 0x10241c).setOrigin(0.5, 0).setDepth(DEPTH.thing - 0.1));
  }
  const offset = h.def.x * 0.37;
  return {
    sync() {
      if (moves) img.setFrame(`${name}-${Math.floor(scene.time.now / 260 + offset) % 2}`);
    },
    destroy() {
      for (const p of parts) p.destroy();
    },
  };
}

interface Perch {
  solid: Solid;
  img: Phaser.GameObjects.Image;
  /** The two pieces of a bough that breaks. */
  halves?: [Phaser.GameObjects.Image, Phaser.GameObjects.Image];
  /** When it was first seen broken or under water, in scene seconds. */
  goneAt?: number;
  /** When he was last thrown by it, in scene seconds. */
  thrownAt: number;
}

/**
 * The forest of Scenario 3 on screen: its scenery in layers, the rivers, what he stands on
 * with everything that breaks, sinks or sags, the vines, and who lives there. It only draws
 * what the Sim says.
 */
export class JungleView {
  private splash: Splash;
  private strips: Array<{ sprite?: Phaser.GameObjects.TileSprite; pieces?: Array<{ img: Phaser.GameObjects.Image; x: number; w: number }>; factor: number; w: number; follow?: number[] }> = [];
  private perches: Perch[] = [];
  /** The strip of ground he runs on, for drawing pieces of it again in front of him at the rivers. */
  private trail?: { name: string; y: number; w: number };
  private vines: Phaser.GameObjects.Image[] = [];
  private flutter: Array<{ img: Phaser.GameObjects.Image; x: number; y: number; phase: number }> = [];

  constructor(
    private scene: Phaser.Scene,
    private sim: Sim,
  ) {
    this.splash = new Splash(scene, sim, 'jungle-water');
    let back = 0;
    let front = 0;
    const layers = layersOf(sim.level.id);
    const own = PHASES[sim.level.id];
    for (const l of layers) {
      const depth = l.front ? FRONT + front++ * 0.1 : (back++ * BACK_TOP) / layers.length;
      const follow = l.follow && own ? own[l.follow] : undefined;
      if (l.pieces) {
        let x = 0;
        const pieces = l.pieces.map((w, k) => {
          const img = scene.add.image(0, l.y, `jungle-${l.name}-${k}`).setOrigin(0, 0).setDepth(depth);
          x += w;
          return { img, x: x - w, w };
        });
        this.strips.push({ pieces, factor: l.factor, w: x, follow });
      } else {
        const sprite = scene.add.tileSprite(0, l.y, VIEW, l.h, `jungle-${l.name}`).setOrigin(0, 0).setDepth(depth);
        this.strips.push({ sprite, factor: l.factor, w: l.w ?? VIEW, follow });
      }
    }
    const trail = layers.find((l) => l.name.endsWith('trail') && !l.pieces);
    this.trail = trail ? { name: trail.name, y: trail.y, w: trail.w ?? VIEW } : undefined;
    this.rivers();
    for (const s of sim.solids) this.perch(s);
    for (const v of sim.vines) {
      const name = `vine-${v.def.length}`;
      const [dx, dy, w, h] = PICTURES[name]!;
      this.vines.push(scene.add.image(v.def.x, v.def.y, ATLAS, name).setOrigin(-dx / w, -dy / h).setDepth(DEPTH.pickup + 0.5));
    }
    for (const s of sim.level.scenery) this.prop(s);
  }

  /** Something he can stand on, if the forest has a picture of it. */
  private perch(s: Solid): void {
    if (!s.name || !(s.name in PICTURES)) return;
    const scene = this.scene;
    const perch: Perch = { solid: s, img: picture(scene, s.name, s.x, s.y, DEPTH.behind), thrownAt: -10 };
    // A post stands in the river: only what is above the water shows.
    if (s.name === 'toco' || s.name === 'cepo') perch.img.setCrop(0, 0, perch.img.width, ART.water.y + 6 - s.y);
    if (s.rotten) {
      perch.halves = [picture(scene, `${s.name}-l`, s.x, s.y, DEPTH.behind).setVisible(false), picture(scene, `${s.name}-r`, s.x, s.y, DEPTH.behind).setVisible(false)];
    }
    this.perches.push(perch);
  }

  /** A sign, an animal, a trunk: something of the scenery that the level places. */
  private prop(s: SceneryDef): void {
    if (s.name === 'morpho') {
      const img = this.scene.add.image(s.x, s.y, ATLAS, 'morpho-0').setDepth(DEPTH.pickup);
      this.flutter.push({ img, x: s.x, y: s.y, phase: s.x * 0.21 });
    } else if (s.name in PICTURES) {
      const img = picture(this.scene, s.name, s.x, s.y, s.name.startsWith('tronco') ? DEPTH.back : DEPTH.behind + 0.2);
      if (s.name === 'placa-corra') {
        // The board is painted empty: what it tells him to do is written in his language, in the middle of it.
        const word = this.scene.add.bitmapText(0, img.y + BOARD.top, 'tiny', STR.game.sprint).setTint(BOARD.ink).setDepth(DEPTH.behind + 0.25);
        word.x = img.x + Math.round((img.width - word.width) / 2);
      }
    }
  }

  /**
   * A piece of forest that a fight has laid ahead of him: its water, what stands in it and its
   * signs. The trail on either side of the water is the fight's own.
   */
  lay(laid: Laid): void {
    const floors = this.sim.level.solids.filter((s) => s.name === 'floor');
    const widthAt = (x: number, side: -1 | 1): number => {
      const f = floors.find((s) => (side < 0 ? Math.abs(s.x + s.w - x) < 1 : Math.abs(s.x - x) < 1));
      return f ? f.w : 0;
    };
    for (const [x0, x1] of laid.waters ?? []) this.river(x0, x1, this.sim.level.spawn.y, widthAt(x0, -1), widthAt(x1, 1));
    for (const s of laid.solids) this.perch(s);
    for (const s of laid.scenery) this.prop(s);
  }

  /** Water wherever the trail is cut: behind him, and a lip of it in front for him to sink behind. */
  private rivers(): void {
    const floors = this.sim.level.solids.filter((s) => s.name === 'floor');
    floors.sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < floors.length; i++) {
      const x0 = floors[i]!.x + floors[i]!.w;
      const x1 = floors[i + 1]!.x;
      if (x1 - x0 < 4) continue;
      this.river(x0, x1, floors[i]!.y, floors[i]!.w, floors[i + 1]!.w);
    }
  }

  /** The water from x0 to x1, between ground at `ground` that is `before` and `after` pixels long. */
  private river(x0: number, x1: number, ground: number, before: number, after: number): void {
    const { y, h } = ART.water;
    this.scene.add.tileSprite(x0, y, x1 - x0, h, 'jungle-water').setOrigin(0, 0).setDepth(BACK_TOP + 0.2);
    this.scene.add.image(x0, y, ATLAS, 'bank-l').setOrigin(0, 0).setDepth(BACK_TOP + 0.3);
    this.scene.add.image(x1 - 5, y, ATLAS, 'bank-r').setOrigin(0, 0).setDepth(BACK_TOP + 0.3);
    this.splash.add(x0, x1, ground + 3);
    const lip = this.scene.add.tileSprite(x0 + 5, ground + 3, x1 - x0 - 10, VIEW - ground - 3, 'jungle-water').setOrigin(0, 0).setDepth(DEPTH.hero + 0.5);
    lip.tilePositionY = ground + 3 - y;
    // The banks and the ground beside them are in front of him too once he is below the trail: he falls in the river, not past it.
    const cut = ground + 3 - y;
    this.scene.add.image(x0, y, ATLAS, 'bank-l').setOrigin(0, 0).setCrop(0, cut, 5, h - cut).setDepth(DEPTH.hero + 0.5);
    this.scene.add.image(x1 - 5, y, ATLAS, 'bank-r').setOrigin(0, 0).setCrop(0, cut, 5, h - cut).setDepth(DEPTH.hero + 0.5);
    const cover = Math.min(before, BANK_COVER);
    this.cover(x0 - cover, cover, ground + 3);
    this.cover(x1, Math.min(after, BANK_COVER), ground + 3);
  }

  /** A piece of the trail drawn again in front of him, from `top` down, exactly over the one behind. */
  private cover(x: number, w: number, top: number): void {
    if (!this.trail || w <= 0) return;
    const piece = this.scene.add.tileSprite(x, top, w, VIEW - top, `jungle-${this.trail.name}`).setOrigin(0, 0).setDepth(DEPTH.hero + 0.5);
    piece.tilePositionX = ((x % this.trail.w) + this.trail.w) % this.trail.w;
    piece.tilePositionY = top - this.trail.y;
  }

  /** Whether the fall he has just had was into water. */
  wet(): boolean {
    return this.splash.wet;
  }

  /** Call when he is thrown by something: the hammock under him sags for a moment. */
  thrown(): void {
    const p = this.sim.player;
    for (const perch of this.perches) {
      const s = perch.solid;
      if (s.hammock && p.x > s.x - 8 && p.x < s.x + s.w + 8) perch.thrownAt = this.now();
    }
  }

  /** True while he hangs from a vine that is past the bottom of its swing: his legs go forward. */
  swingingForward(clock: number): boolean {
    const v = this.sim.vines[this.sim.player.vine];
    return v !== undefined && vineAngle(v, clock) >= 0;
  }

  /** Call every frame. `back` is how many seconds before the Sim's last step this frame shows. */
  update(camX: number, back: number): void {
    this.splash.update();
    for (const s of this.strips) {
      const along = Math.round(camX * s.factor);
      // How dark or dense the forest is at the middle of the view, between the two numbers nearest it.
      const at = Math.max(0, (camX + VIEW / 2) / VIEW);
      const k = Math.min(Math.floor(at), (s.follow?.length ?? 2) - 2);
      const alpha = s.follow ? s.follow[k]! + (s.follow[k + 1]! - s.follow[k]!) * Math.min(1, at - k) : 1;
      if (s.sprite) {
        s.sprite.x = camX;
        s.sprite.tilePositionX = along % s.w;
        s.sprite.setAlpha(alpha).setVisible(alpha > 0.01);
      }
      for (const piece of s.pieces ?? []) {
        const x = piece.x - along;
        piece.img.setVisible(x < VIEW && x + piece.w > 0);
        piece.img.x = camX + x;
      }
    }
    const now = this.now();
    for (const perch of this.perches) this.drawPerch(perch, now);
    const clock = this.sim.clock - back;
    this.sim.vines.forEach((v, i) => this.vines[i]!.setRotation(-vineAngle(v, clock)));
    for (const f of this.flutter) {
      f.img.setFrame(`morpho-${Math.floor(now * 7 + f.phase) % 2}`);
      f.img.setPosition(f.x + Math.sin(now * 1.3 + f.phase) * 3, f.y + Math.sin(now * 2.1 + f.phase) * 2);
    }
  }

  private now(): number {
    return this.scene.time.now / 1000;
  }

  private drawPerch(perch: Perch, now: number): void {
    const s = perch.solid;
    const [dx, dy] = PICTURES[s.name!]!;
    if (s.gone && perch.goneAt === undefined) perch.goneAt = now;
    if (!s.gone) perch.goneAt = undefined;
    const age = perch.goneAt === undefined ? -1 : now - perch.goneAt;
    if (perch.halves) {
      // A broken bough: its two pieces fall away from where he went through.
      perch.img.setVisible(age < 0);
      perch.halves.forEach((half, k) => {
        const side = k === 0 ? -1 : 1;
        half.setVisible(age >= 0 && age < 1.2);
        if (age >= 0) half.setPosition(s.x + dx + k * (s.w / 2) + side * age * 26, s.y + dy + age * age * 260).setAngle(side * age * 70);
      });
      return;
    }
    if (s.sinks) {
      // A caiman: it trembles under him, goes down, and comes back up.
      const warned = s.since !== undefined && !s.gone;
      const down = age < 0 ? 0 : Math.min(1, age / 0.25);
      const up = s.since === undefined ? 0 : Math.max(0, (this.sim.clock - s.since - JUNGLE.caimanHold - JUNGLE.caimanUnder + 0.3) / 0.3);
      const depth = Math.max(0, down - Math.min(1, up));
      perch.img.setPosition(s.x + dx + (warned ? Math.sin(now * 60) * 0.8 : 0), s.y + dy + depth * 12);
      perch.img.setAlpha(1 - depth * 0.85);
      return;
    }
    // A bough of a fight's arena that has given way to a stretch is simply not there.
    perch.img.setVisible(!s.gone);
    if (s.hammock) {
      const sag = now - perch.thrownAt;
      perch.img.setY(s.y + dy + (sag < 0.16 ? 3 * Math.sin((sag / 0.16) * Math.PI) : 0));
    }
  }
}

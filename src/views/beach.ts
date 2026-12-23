import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Hazard } from '../game/hazards';
import type { Level, SceneryDef } from '../game/level';
import { type Span, clearings, company, quietSpans, shown } from '../game/quiet';
import type { Sim } from '../game/sim';
import type { Laid } from '../game/stretch';
import type { Solid } from '../game/types';
import { BEACH, JUNGLE } from '../tuning';
import ART from './beach.json';
import type { View } from './greybox';
import { DEPTH } from './objects';
import { SEA_PERIOD, Sea, type SeaArt, hash01 } from './sea';
import { Splash } from './splash';

/** The beach is painted three times over: at midday, at sunset and in the last light. */
export const BEACH_LIGHTS = ['noon', 'sunset', 'dusk'] as const;
export type BeachLight = (typeof BEACH_LIGHTS)[number];

/** Where each picture sits against the thing it shows, and its size: [dx, dy, width, height]. */
const PICTURES = ART.pictures as unknown as Record<string, [number, number, number, number]>;

interface LayerArt {
  name: string;
  y?: number;
  h?: number;
  w?: number;
  factor?: number;
  front?: boolean;
  /** Pixels a second it drifts by itself, and where it starts. */
  drift?: number;
  offset?: number;
  /** Where the strip is empty: it is taken away behind a high tide, and ends at one of these. */
  gaps?: number[];
}
interface CastArt {
  name: string;
  /** How far in from the horizon it floats, 0 to 1. */
  d: number;
  x: number;
  v: number;
  span: number;
  h: number;
  kind: string;
}
interface LightArt {
  shore: number;
  layers: LayerArt[];
  sea: SeaArt;
  cast: CastArt[];
  riders: number;
  gulls: number;
  pipas: number;
  plane: boolean;
  tideGlint: string;
  shade: [string, number];
}
const LIGHTS = ART.moods as unknown as Record<BeachLight, LightArt>;
const HORIZON = ART.horizon;
const [EDGE_W, EDGE_X, EDGE_FRAMES] = ART.edge as [number, number, number];
/** A tide's two edges are pictures; between them the water is a strip. This is how far in from each end the strip starts. */
const EDGE_IN = EDGE_W - EDGE_X;

export const beachAtlas = (light: BeachLight): string => `beach-${light}`;

/** Every scenery picture of one light, as painted by tools/art/build_beach.py. */
export function beachLayerKeys(light: BeachLight): string[] {
  const keys = LIGHTS[light].layers.filter((l) => l.name === 'sea' || l.factor !== undefined).map((l) => `beach-${light}-${l.name}`);
  return [...keys, `beach-${light}-tide`];
}

/** The light a beach phase is played in: what its map says, or the hour of its place in the act. */
export function beachLight(level: Level, asked?: string | null): BeachLight {
  const known = (name?: string | null): name is BeachLight => !!name && (BEACH_LIGHTS as readonly string[]).includes(name);
  if (known(asked)) return asked;
  if (known(level.light)) return level.light;
  return level.id === '4-2' ? 'sunset' : level.id === '4-3' ? 'dusk' : 'noon';
}

export function hasBeachPicture(name: string): boolean {
  return name in PICTURES || `${name}-0` in PICTURES;
}

/** Nothing of the scenery is drawn above this, and what hangs in front of him starts at FRONT. */
const BACK_TOP = 5;
const FRONT = DEPTH.front + 2;
const IN_FRONT = DEPTH.hero + 0.5;
/** How far from a tide the sand is drawn again in front of him: further than he can drift while he falls. */
const BANK_COVER = 96;
/** What floats bobs a little. */
const AFLOAT = new Set(['canoa', 'boia', 'bodyboard', 'bodyboard-aqua', 'colchao']);

const hex = (c: string): number => Number.parseInt(c.slice(1), 16);
const mod = (a: number, b: number): number => ((a % b) + b) % b;
const seconds = (scene: Phaser.Scene): number => scene.time.now / 1000;

function picture(scene: Phaser.Scene, atlas: string, name: string, ax: number, ay: number, depth: number): Phaser.GameObjects.Image {
  const [dx, dy] = PICTURES[name]!;
  return scene.add.image(ax + dx, ay + dy, atlas, name).setOrigin(0, 0).setDepth(depth);
}

/** An obstacle of the beach. Returns nothing for a kind the beach has no picture of: the dog and the ball are the city's. */
export function beachHazardView(scene: Phaser.Scene, h: Hazard, light: BeachLight): View | undefined {
  const name = h.kind.name;
  const moves = `${name}-0` in PICTURES;
  if (!moves && !(name in PICTURES)) return undefined;
  const atlas = beachAtlas(light);
  const [shadeColour, shadeAlpha] = LIGHTS[light].shade;
  const first = moves ? `${name}-0` : name;
  const [dx, dy, w, hgt] = PICTURES[first]!;
  const img = picture(scene, atlas, first, h.x, h.y, DEPTH.thing);
  const parts: Phaser.GameObjects.GameObject[] = [img];
  const stands = dy + hgt >= -2;
  const shadow = stands || name === 'coco' ? scene.add.ellipse(h.x + dx + w / 2, h.y + 1, w + 2, 5, hex(shadeColour), shadeAlpha).setDepth(DEPTH.shadow) : undefined;
  if (shadow) parts.push(shadow);
  if (name === 'crab') parts.push(picture(scene, atlas, 'burrow', h.def.x + h.kind.w / 2, h.y + 2, DEPTH.shadow + 0.1));
  if (name === 'coco') parts.push(picture(scene, atlas, 'coqueiro', h.def.x + h.kind.w / 2, h.y + 2, DEPTH.back));
  const offset = h.def.x * 0.37;
  return {
    sync() {
      const now = seconds(scene);
      if (moves) img.setFrame(`${name}-${Math.floor(now / (name === 'crab' ? 0.11 : 0.26) + offset) % 2}`);
      let x = h.x + dx;
      let y = h.y + dy;
      if (name === 'crab') {
        const out = h.data.out ?? 0;
        img.setVisible(out > 0.05);
        shadow?.setVisible(out > 0.05);
      } else if (name === 'coco') {
        const up = h.data.up ?? 0;
        const waiting = (h.data.t ?? -1) < 0;
        // In the palm it stirs before it lets go. Its shadow is on the sand the whole time, and grows as it comes.
        x += waiting ? Math.round(Math.sin(now * 9 + offset)) : 0;
        y -= up;
        const near = 1 - up / BEACH.cocoHeight;
        shadow?.setScale(0.5 + 0.5 * near, 1).setAlpha(shadeAlpha * (0.55 + 0.45 * near));
      } else if (name === 'gaivota') {
        y += Math.round(Math.sin(now * 2.2 + offset));
      }
      img.setPosition(x, y);
      if (shadow && name !== 'coco') shadow.setX(h.x + dx + w / 2);
    },
    destroy() {
      for (const p of parts) p.destroy();
    },
  };
}

interface Perch {
  solid: Solid;
  img: Phaser.GameObjects.Image;
  /** When it was first seen under water, in scene seconds. */
  goneAt?: number;
  /** When he was last thrown by it, in scene seconds. */
  thrownAt: number;
}

interface Tide {
  /** The four pieces of its edges: each side behind him and in front of him, with the rows each shows. */
  edges: Array<{ img: Phaser.GameObjects.Image; y: number; h: number }>;
  glints: Phaser.GameObjects.Rectangle[];
}

/**
 * The beach of Scenario 4 on screen: the sky, the coast, the sea with its waves and whoever is
 * on it, the sand behind the lane and its crowd, the lane, the tide where the sand is cut, what
 * he stands on, and the leaves in front. It only draws what the Sim says.
 */
export class BeachView {
  private splash: Splash;
  readonly light: BeachLight;
  private art: LightArt;
  private atlas: string;
  private strips: Array<{ sprite: Phaser.GameObjects.TileSprite; factor: number; w: number; h: number; drift: number; offset: number; cleared: Span[] }> = [];
  /** Where the tide is in across the lane: the beach behind it is deserted. */
  private quiet: Span[] = [];
  private fixed: Phaser.GameObjects.Image[] = [];
  private sea!: Sea;
  private seaTexture!: Phaser.Textures.CanvasTexture;
  private seaPixels!: ImageData;
  private seaFrame = 0;
  private cast: Array<{ img: Phaser.GameObjects.Image; art: CastArt }> = [];
  private riders: Phaser.GameObjects.Image[] = [];
  private gulls: Phaser.GameObjects.Image[] = [];
  private pipas: Array<{ img: Phaser.GameObjects.Image; line: Phaser.GameObjects.Line }> = [];
  private plane?: { plane: Phaser.GameObjects.Image; banner: Phaser.GameObjects.Image };
  private perches: Perch[] = [];
  private tides: Tide[] = [];
  private lane?: { key: string; y: number; w: number };
  private tick = -1;

  constructor(
    private scene: Phaser.Scene,
    private sim: Sim,
    light: BeachLight,
  ) {
    this.light = light;
    this.splash = new Splash(scene, sim, `beach-${light}-tide`);
    this.art = LIGHTS[light];
    this.atlas = beachAtlas(light);
    const layers = this.art.layers;
    this.quiet = quietSpans(sim.level.solids.filter((s) => s.name === 'floor'), BEACH.holeMax, BEACH.quietJoin);
    let back = 0;
    let front = 0;
    for (const l of layers) {
      const depth = l.front ? FRONT + front++ * 0.1 : (back++ * BACK_TOP) / layers.length;
      const key = `beach-${light}-${l.name}`;
      if (l.name === 'air') this.air(depth);
      else if (l.name === 'cast') this.people(depth);
      else if (l.name === 'sea') this.water(key, depth);
      else if (!l.factor) this.fixed.push(scene.add.image(0, l.y!, key).setOrigin(0, 0).setDepth(depth));
      else {
        const sprite = scene.add.tileSprite(0, l.y!, VIEW, l.h!, key).setOrigin(0, 0).setDepth(depth);
        const cleared = l.gaps ? clearings(this.quiet, l.factor, l.offset ?? 0, VIEW, l.gaps, l.w!) : [];
        this.strips.push({ sprite, factor: l.factor, w: l.w!, h: l.h!, drift: l.drift ?? 0, offset: l.offset ?? 0, cleared });
        if (l.name === 'lane') this.lane = { key, y: l.y!, w: l.w! };
      }
    }
    this.gaps();
    for (const s of sim.solids) this.perch(s);
    for (const s of sim.level.scenery) this.prop(s);
  }

  /** The sea: a small picture of its own that is painted again as the waves come in. */
  private water(key: string, depth: number): void {
    const scene = this.scene;
    const source = scene.textures.get(key).getSourceImage() as HTMLImageElement;
    const name = 'beach-sea';
    if (scene.textures.exists(name)) scene.textures.remove(name);
    const texture = scene.textures.createCanvas(name, source.width, source.height)!;
    texture.context.drawImage(source, 0, 0);
    const still = texture.context.getImageData(0, 0, source.width, source.height);
    this.sea = new Sea(new Uint8ClampedArray(still.data), source.width, HORIZON, this.art.shore, this.art.sea);
    this.seaTexture = texture;
    this.seaPixels = still;
    this.fixed.push(scene.add.image(0, HORIZON, name).setOrigin(0, 0).setDepth(depth));
  }

  /** Whoever is out on the water. */
  private people(depth: number): void {
    for (const art of this.art.cast) this.cast.push({ img: this.scene.add.image(0, 0, this.atlas, `cast-${art.name}-0`).setOrigin(0, 0).setDepth(depth), art });
    for (let k = 0; k < Math.min(3, this.art.riders); k++) this.riders.push(this.scene.add.image(0, 0, this.atlas, 'cast-ride-0').setOrigin(0, 0).setDepth(depth + 0.01).setVisible(false));
  }

  /** What is in the sky: gulls, paper kites, and the aeroplane with its banner. */
  private air(depth: number): void {
    const scene = this.scene;
    for (let n = 0; n < this.art.gulls; n++) this.gulls.push(scene.add.image(0, 0, this.atlas, 'gull-0').setOrigin(0, 0).setDepth(depth));
    for (let n = 0; n < this.art.pipas; n++) {
      const line = scene.add.line(0, 0, 0, 0, 1, 1, 0xffffff, 0.43).setOrigin(0, 0).setDepth(depth);
      this.pipas.push({ img: scene.add.image(0, 0, this.atlas, `pipa-${n}`).setOrigin(0, 0).setDepth(depth), line });
    }
    if (this.art.plane) {
      this.plane = { plane: scene.add.image(0, 0, this.atlas, 'plane').setOrigin(0, 0).setDepth(depth), banner: scene.add.image(0, 0, this.atlas, 'banner').setOrigin(0, 0).setDepth(depth) };
    }
  }

  /** Something he can stand on, if the beach has a picture of it. */
  private perch(s: Solid): void {
    if (!s.name || !(s.name in PICTURES)) return;
    // The restaurant stands behind the kiosks beside it.
    const depth = s.name === 'restaurante' ? DEPTH.behind - 0.2 : DEPTH.behind;
    this.perches.push({ solid: s, img: picture(this.scene, this.atlas, s.name, s.x, s.y, depth), thrownAt: -10 });
  }

  /** A sign, a bucket, a heap of sand: something of the scenery that the level places. */
  private prop(s: SceneryDef): void {
    if (s.name in PICTURES) picture(this.scene, this.atlas, s.name, s.x, s.y, DEPTH.behind + 0.2);
  }

  /** A piece of beach that a fight has laid ahead of him: its water, what stands in it and its signs. */
  lay(laid: Laid): void {
    const floors = this.sim.level.solids.filter((s) => s.name === 'floor');
    const widthAt = (x: number, side: -1 | 1): number => {
      const f = floors.find((s) => (side < 0 ? Math.abs(s.x + s.w - x) < 1 : Math.abs(s.x - x) < 1));
      return f ? f.w : 0;
    };
    for (const [x0, x1] of laid.waters ?? []) this.gap(x0, x1, this.sim.level.spawn.y, widthAt(x0, -1), widthAt(x1, 1));
    for (const s of laid.solids) this.perch(s);
    for (const s of laid.scenery) this.prop(s);
  }

  /** A hole that a fight has just dug in the lane. */
  dig(x0: number, x1: number): void {
    this.gap(x0, x1, this.sim.level.spawn.y, 0, 0);
  }

  /** Wherever the sand is cut: a hole a child dug, when it is narrow, and otherwise the tide. */
  private gaps(): void {
    const floors = this.sim.level.solids.filter((s) => s.name === 'floor');
    floors.sort((a, b) => a.x - b.x);
    for (let i = 0; i + 1 < floors.length; i++) {
      const x0 = floors[i]!.x + floors[i]!.w;
      const x1 = floors[i + 1]!.x;
      if (x1 - x0 < 4) continue;
      this.gap(x0, x1, floors[i]!.y, floors[i]!.w, floors[i + 1]!.w);
    }
  }

  private gap(x0: number, x1: number, ground: number, before: number, after: number): void {
    if (x1 - x0 < BEACH.holeMax) {
      const [, , w] = PICTURES.hole!;
      picture(this.scene, this.atlas, 'hole', x0, ground, BACK_TOP + 0.2).setScale((x1 - x0 + 16) / w, 1);
      return;
    }
    this.tide(x0, x1, ground, before, after);
  }

  /**
   * The sea across the lane from x0 to x1. It is one piece of water from the shore line to the
   * bottom of the view, with a drawn edge at each end: wet sand, pale shallows and a line of
   * foam that breathes. What is below his feet is in front of him, so he sinks behind it.
   */
  private tide(x0: number, x1: number, ground: number, before: number, after: number): void {
    const scene = this.scene;
    const top = this.art.shore + 1;
    const lip = ground + 3;
    const key = `beach-${this.light}-tide` as const;
    this.splash.add(x0, x1, lip);
    // The water runs a little way under each drawn edge, so that no sand shows between the two.
    const from = x0 + EDGE_IN - 2;
    const wide = Math.max(0, x1 - x0 - EDGE_IN * 2 + 4);
    scene.add.tileSprite(from, top, wide, lip - top, key).setOrigin(0, 0).setDepth(BACK_TOP + 0.2);
    const front = scene.add.tileSprite(from, lip, wide, VIEW - lip, key).setOrigin(0, 0).setDepth(IN_FRONT);
    front.tilePositionY = lip - top;
    // The sand beside it is in front of him too once he is below it: he falls in the sea, not past it.
    const cover = Math.min(before, BANK_COVER);
    this.cover(x0 - cover, cover + 10, lip);
    this.cover(x1 - 10, Math.min(after, BANK_COVER) + 10, lip);
    const tide: Tide = { edges: [], glints: [] };
    for (const [x, flip] of [[x0 - EDGE_X, false], [x1 - EDGE_IN, true]] as const) {
      for (const [y, h, depth] of [[0, lip - top, BACK_TOP + 0.3], [lip - top, VIEW - lip, IN_FRONT + 0.1]] as const) {
        const img = scene.add.image(x, top, this.atlas, 'tide-2').setOrigin(0, 0).setFlipX(flip).setCrop(0, y, EDGE_W, h).setDepth(depth);
        tide.edges.push({ img, y, h });
      }
    }
    // Light on it, well inside its edges.
    const glint = hex(this.art.tideGlint);
    const room = x1 - x0 - 40;
    const count = room > 0 ? Math.min(40, Math.max(8, (x1 - x0) / 2)) : 0;
    for (let n = 0; n < count; n++) {
      const gy = top + 2 + Math.floor(hash01(n, 6) * (VIEW - top - 5));
      const gx = x0 + 16 + Math.floor(hash01(n, 5, x0) * room);
      tide.glints.push(scene.add.rectangle(gx, gy, 3 + (n % 6), 1, glint, 0.45).setOrigin(0, 0).setDepth(gy < lip ? BACK_TOP + 0.25 : IN_FRONT + 0.05));
    }
    this.tides.push(tide);
  }

  /** A piece of the lane drawn again in front of him, from `top` down, exactly over the one behind. */
  private cover(x: number, w: number, top: number): void {
    if (!this.lane || w <= 0) return;
    const piece = this.scene.add.tileSprite(x, top, w, VIEW - top, this.lane.key).setOrigin(0, 0).setDepth(IN_FRONT - 0.1);
    piece.tilePositionX = mod(x, this.lane.w);
    piece.tilePositionY = top - this.lane.y;
  }

  /** Whether the fall he has just had was into water. */
  wet(): boolean {
    return this.splash.wet;
  }

  /** Call when he is thrown by something: the parasol under him gives for a moment. */
  thrown(): void {
    const p = this.sim.player;
    for (const perch of this.perches) {
      const s = perch.solid;
      if (s.hammock && p.x > s.x - 8 && p.x < s.x + s.w + 8) perch.thrownAt = seconds(this.scene);
    }
  }

  /** The beach has no vines. */
  swingingForward(): boolean {
    return false;
  }

  /** Call every frame. */
  update(camX: number): void {
    this.splash.update();
    const now = seconds(this.scene);
    for (const img of this.fixed) img.x = camX;
    for (const s of this.strips) {
      const left = Math.round(camX * s.factor + now * s.drift + s.offset);
      // The people, the palms and the leaves in front end where a deserted stretch begins.
      const part = s.cleared.length ? shown(left, VIEW, s.cleared) : ([left, left + VIEW] as Span);
      s.sprite.setVisible(part !== null);
      if (!part) continue;
      if (s.sprite.width !== part[1] - part[0]) s.sprite.setSize(part[1] - part[0], s.h);
      s.sprite.x = camX + part[0] - left;
      s.sprite.tilePositionX = mod(part[0], s.w);
    }
    // Nobody is out on the sea either, and no kite is up, while the tide is across the lane.
    const seen = company(camX, VIEW, this.quiet, BEACH.quietRamp);
    // The waves are painted every other frame: they are slow, and it halves the work.
    if (this.seaFrame++ % 2 === 0) {
      this.sea.paint(this.seaPixels.data, camX, now);
      this.seaTexture.context.putImageData(this.seaPixels, 0, 0);
      this.seaTexture.refresh();
    }
    this.afloat(camX, now, seen);
    this.flying(camX, now, seen);
    for (const perch of this.perches) this.drawPerch(perch, now);
    // The water's edge breathes in and out, and the light on it flickers.
    const frame = `tide-${Math.round((EDGE_FRAMES - 1) / 2 + ((EDGE_FRAMES - 1) / 2) * Math.sin(now * 2.3))}`;
    const tick = Math.floor(now * 3);
    for (const tide of this.tides) {
      for (const e of tide.edges) if (e.img.frame.name !== frame) e.img.setFrame(frame).setCrop(0, e.y, EDGE_W, e.h);
      if (tick !== this.tick) tide.glints.forEach((g, n) => g.setVisible(hash01(n, tick) >= 0.35));
    }
    this.tick = tick;
  }

  /** The boats, the bathers and whoever is up and riding: each where the swell has it. */
  private afloat(camX: number, now: number, seen: number): void {
    const sea = this.sea;
    for (const { img, art } of this.cast) {
      const x = mod(art.x + art.v * now - camX * (0.05 + 0.32 * art.d), art.span) - 80;
      const still = art.kind === 'swim' || art.kind === 'sit' || art.kind === 'buoy';
      img.setFrame(`cast-${art.name}-${Math.floor(now * (art.kind === 'jetski' ? 8 : 2.2) + art.x) % 2}`);
      img.setFlipX(art.v < 0 && !still);
      img.setPosition(camX + Math.round(x), Math.round(sea.floatY(art.d, now, x)) - art.h + 2 + (art.kind === 'swim' ? 1 : 0));
      img.setVisible(seen > 0 && x < VIEW + 10 && x + img.width > 0).setAlpha(seen);
    }
    let k = 0;
    for (const w of sea.waves) {
      if (k >= this.riders.length || mod(w.i, 2) !== 0 || !(w.f > 0.4 && w.f < 0.9)) continue;
      const x = mod(hash01(w.i, 21) * 300 + 34 * (now - w.i * SEA_PERIOD) - camX * w.par, 340) - 50;
      if (x <= -20 || x >= VIEW) continue;
      const [y, h] = sea.crest(w.i, w.f, x + camX * w.par);
      this.riders[k++]!.setFrame(`cast-ride-${mod(w.i, 4)}`).setPosition(camX + Math.floor(x) - 10, Math.floor(y - h * 0.5) - 14).setVisible(seen > 0).setAlpha(seen);
    }
    for (; k < this.riders.length; k++) this.riders[k]!.setVisible(false);
  }

  private flying(camX: number, now: number, seen: number): void {
    this.gulls.forEach((g, n) => {
      const x = mod(hash01(n, 1) * 400 + (14 + 9 * n) * now - camX * 0.05, 420) - 60;
      g.setFrame(`gull-${Math.floor(now * 4 + n) % 2}`).setPosition(camX + Math.floor(x), Math.floor(28 + hash01(n, 2) * 56 + 3 * Math.sin(now * 1.3 + n)));
    });
    this.pipas.forEach(({ img, line }, n) => {
      const x = Math.floor(mod(hash01(n, 31) * 700 - camX * 0.1, 700) - 60);
      const y = Math.floor(20 + hash01(n, 32) * 30 + 2.5 * Math.sin(now * 1.1 + n * 2));
      img.setPosition(camX + x + Math.round(2 * Math.sin(now * 0.8 + n)), y);
      // Its line goes down behind the sea, to a child somewhere on the sand.
      line.setTo(camX + x + 6, y + 7, camX + x - 50, HORIZON + 80);
      img.setAlpha(seen);
      line.setAlpha(seen);
    });
    if (this.plane) {
      const x = Math.floor(mod(300 - 26 * now - camX * 0.06, 620) - 180);
      const y = Math.floor(12 + 1.5 * Math.sin(now * 1.7));
      this.plane.plane.setPosition(camX + x, y);
      this.plane.banner.setPosition(camX + x + this.plane.plane.width - 2, y + 1);
    }
  }

  private drawPerch(perch: Perch, now: number): void {
    const s = perch.solid;
    const [dx, dy] = PICTURES[s.name!]!;
    if (s.gone && perch.goneAt === undefined) perch.goneAt = now;
    if (!s.gone) perch.goneAt = undefined;
    const bob = AFLOAT.has(s.name!) ? Math.round(1.2 * Math.sin(now * 2.4 + s.x)) : 0;
    if (s.sinks) {
      // An air mattress: it trembles under him, folds and goes under, and comes back up.
      const age = perch.goneAt === undefined ? -1 : now - perch.goneAt;
      const warned = s.since !== undefined && !s.gone;
      const down = age < 0 ? 0 : Math.min(1, age / 0.25);
      const up = s.since === undefined ? 0 : Math.max(0, (this.sim.clock - s.since - JUNGLE.caimanHold - JUNGLE.caimanUnder + 0.3) / 0.3);
      const depth = Math.max(0, down - Math.min(1, up));
      perch.img.setPosition(s.x + dx + (warned ? Math.sin(now * 60) * 0.8 : 0), s.y + dy + bob + depth * 12);
      perch.img.setAlpha(1 - depth * 0.85);
      return;
    }
    perch.img.setVisible(!s.gone);
    const sag = now - perch.thrownAt;
    perch.img.setY(s.y + dy + bob + (s.hammock && sag < 0.16 ? 3 * Math.sin((sag / 0.16) * Math.PI) : 0));
  }
}

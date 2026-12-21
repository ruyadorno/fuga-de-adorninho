import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Level } from '../game/level';
import type { Solid } from '../game/types';

/** Where the wall meets the floor, in game pixels. Floor pictures start here. */
export const FLOOR_Y = 196;

/** Every background picture, as painted by tools/art/build_scenery.py. */
export const LAYER_KEYS = [
  'sky',
  'skyline',
  'office-wall',
  'office-cubicles',
  'office-floor',
  'corridor-wall',
  'corridor-floor',
  'lobby-wall',
  'lobby-floor',
  'street-mid',
  'street-facade',
  'avenue-facade',
  'walk-sp',
  'walk-wave',
  'walk-concrete',
  'pit-manhole',
  'pit-trench',
] as const;

type LayerKey = (typeof LAYER_KEYS)[number];

/** A picture that repeats sideways. `factor` is how fast it scrolls: 1 moves with the ground, 0 never moves. */
interface LayerDef {
  key: LayerKey;
  y: number;
  factor: number;
}

interface PlaceDef {
  layers: LayerDef[];
  floor: LayerKey;
  /**
   * Where one building ends and the next begins in the place's front layer, in picture
   * columns from 0 to the picture's width. A remix shows the buildings in another order.
   * Keep in step with the walls painted in tools/art/scenery.py and avenue.py.
   */
  blocks?: readonly number[];
}

/** The pavements of the city. A level switches between them with "floor:" points. */
const FLOORS = { sp: 'walk-sp', wave: 'walk-wave', concrete: 'walk-concrete' } as const satisfies Record<string, LayerKey>;

export type FloorName = keyof typeof FLOORS;

const PLACES = {
  office: {
    layers: [
      { key: 'sky', y: 0, factor: 0.05 },
      { key: 'skyline', y: 52, factor: 0.15 },
      { key: 'office-wall', y: 0, factor: 0.6 },
      { key: 'office-cubicles', y: 120, factor: 0.8 },
    ],
    floor: 'office-floor',
  },
  corridor: {
    layers: [{ key: 'corridor-wall', y: 0, factor: 0.8 }],
    floor: 'corridor-floor',
  },
  lobby: {
    layers: [{ key: 'lobby-wall', y: 0, factor: 0.7 }],
    floor: 'lobby-floor',
  },
  street: {
    layers: [
      { key: 'sky', y: 0, factor: 0.05 },
      { key: 'skyline', y: 22, factor: 0.15 },
      { key: 'street-mid', y: 30, factor: 0.35 },
      { key: 'street-facade', y: 0, factor: 1 },
    ],
    floor: 'walk-sp',
    blocks: [0, 120, 240, 360, 480, 600, 720],
  },
  avenue: {
    layers: [
      { key: 'sky', y: 0, factor: 0.05 },
      { key: 'skyline', y: 22, factor: 0.15 },
      { key: 'street-mid', y: 30, factor: 0.35 },
      { key: 'avenue-facade', y: 0, factor: 1 },
    ],
    floor: 'walk-wave',
    blocks: [0, 120, 250, 410, 510, 610, 720],
  },
} satisfies Record<string, PlaceDef>;

export type PlaceName = keyof typeof PLACES;

/** A stretch of the level that looks like one place. Storey 0 is upstairs, 1 is street level. */
export interface Stretch {
  place: PlaceName;
  x0: number;
  x1: number;
  /** Shown only while the scene is on this storey. Leave out to show always. */
  storey?: 0 | 1;
  /** The pavement here, when it is not the place's own. */
  floor?: FloorName;
  /** The picture column of the front layer that sits at x0, to show a chosen building here. */
  from?: number;
}

interface Strip {
  sprite: Phaser.GameObjects.TileSprite;
  key: string;
  x0: number;
  x1: number;
  factor: number;
  storey?: 0 | 1;
  /** Added to the picture column, for a strip that shows a chosen part of its picture. */
  shift: number;
}

/** A scenery point named "place:street" starts that backdrop at its x. */
const PLACE_PREFIX = 'place:';
/** A scenery point named "floor:wave" changes the pavement from its x on, whatever the place. */
const FLOOR_PREFIX = 'floor:';

/**
 * Works out the stretches of a level from the things placed in it. A level names its
 * backdrops with "place:" points. Everything up to the lift is upstairs (storey 0);
 * the first place after it is the floor the lift opens on.
 */
export function stretchesOf(level: Level): Stretch[] {
  const lift = level.hazards.find((h) => h.kind === 'elevator');
  const cuts = level.scenery.filter((s) => s.name.startsWith(PLACE_PREFIX)).map((s) => ({ place: s.name.slice(PLACE_PREFIX.length), x: s.x }));
  cuts.sort((a, b) => a.x - b.x);
  if (cuts.length === 0) return [{ place: 'office', x0: -Infinity, x1: Infinity }];
  let landed = false;
  const stretches = cuts.map((c, i) => {
    if (!(c.place in PLACES)) throw new Error(`Unknown place "${c.place}". Known: ${Object.keys(PLACES).join(', ')}`);
    const st: Stretch = { place: c.place as PlaceName, x0: i === 0 ? -Infinity : c.x, x1: cuts[i + 1]?.x ?? Infinity };
    if (lift && c.x <= lift.x) {
      st.storey = 0;
      st.x1 = Math.min(st.x1, lift.x + LIFT_WALL_RIGHT);
    } else if (lift && !landed) {
      landed = true;
      st.storey = 1;
      st.x0 = lift.x - 160;
    }
    return st;
  });
  return withFloors(stretches, level);
}

/** Cuts the stretches again wherever the level changes the pavement. */
function withFloors(stretches: Stretch[], level: Level): Stretch[] {
  const floors = level.scenery.filter((s) => s.name.startsWith(FLOOR_PREFIX)).map((s) => ({ floor: s.name.slice(FLOOR_PREFIX.length), x: s.x }));
  if (floors.length === 0) return stretches;
  floors.sort((a, b) => a.x - b.x);
  for (const f of floors) if (!(f.floor in FLOORS)) throw new Error(`Unknown floor "${f.floor}". Known: ${Object.keys(FLOORS).join(', ')}`);
  const out: Stretch[] = [];
  for (const st of stretches) {
    // The pavement in force where the stretch starts, then one piece for each change inside it.
    // The level begins on its first pavement, wherever that point was put.
    const edges = [st.x0, ...floors.slice(1).map((f) => f.x).filter((x) => x > st.x0 && x < st.x1), st.x1];
    for (let i = 0; i + 1 < edges.length; i++) {
      const x0 = edges[i]!;
      const current = floors.filter((f) => f.x <= x0).at(-1) ?? floors[0]!;
      out.push({ ...st, x0, x1: edges[i + 1]!, floor: current.floor as FloorName });
    }
  }
  return out;
}

/** A small repeatable random number generator, so a remix is the same on every visit. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A long street made of the buildings of several places in a shuffled order, with the
 * pavement changing every few buildings. No building comes back before most of the
 * others have gone by, so the eye finds no loop. After `length` the last place goes on.
 */
export function remixStretches(places: readonly PlaceName[], length: number, seed = 7): Stretch[] {
  const buildings: Array<{ place: PlaceName; from: number; width: number }> = [];
  for (const place of places) {
    const blocks = (PLACES[place] as PlaceDef).blocks;
    if (!blocks) throw new Error(`The place "${place}" has no buildings to remix.`);
    for (let i = 0; i + 1 < blocks.length; i++) buildings.push({ place, from: blocks[i]!, width: blocks[i + 1]! - blocks[i]! });
  }
  const random = rng(seed);
  const floors = Object.keys(FLOORS) as FloorName[];
  const recent: number[] = [];
  const keepApart = Math.max(1, Math.floor(buildings.length * 0.6));
  const out: Stretch[] = [];
  let x = 0;
  let floor = 0;
  let untilNextFloor = 0;
  while (x < length) {
    let pick = Math.floor(random() * buildings.length);
    while (recent.includes(pick)) pick = (pick + 1) % buildings.length;
    recent.push(pick);
    if (recent.length > keepApart) recent.shift();
    if (untilNextFloor <= 0) {
      floor = (floor + 1 + Math.floor(random() * (floors.length - 1))) % floors.length;
      untilNextFloor = 2 + Math.floor(random() * 3);
    }
    untilNextFloor--;
    const b = buildings[pick]!;
    out.push({ place: b.place, x0: x, x1: x + b.width, from: b.from, floor: floors[floor]! });
    x += b.width;
  }
  out.push({ place: places[places.length - 1]!, x0: x, x1: Infinity });
  return out;
}

/** How far the lift's wall reaches right of the lift's left edge. */
export const LIFT_WALL_RIGHT = 58;

function isFloor(s: Solid): boolean {
  return s.name === 'floor' || (!s.name && s.y + s.h >= VIEW);
}

/**
 * Everything behind the action: sky, walls and the floor, in layers that scroll at
 * different speeds. Each stretch of the level is a window onto its own set of layers,
 * so the office ends at a wall and the street begins at a door.
 */
export class Backdrop {
  private strips: Strip[] = [];
  private storey: 0 | 1 = 0;

  constructor(
    private scene: Phaser.Scene,
    level: Level,
    stretches: Stretch[] = stretchesOf(level),
  ) {
    const floors = level.solids.filter(isFloor);
    floors.sort((a, b) => a.x - b.x);
    for (const st of stretches) {
      const place: PlaceDef = PLACES[st.place];
      // Only the front layer takes a chosen building: the layers behind it run on unbroken.
      const shift = st.from === undefined ? 0 : st.from - st.x0;
      place.layers.forEach((l, i) => this.addStrip(l.key, l.y, i, st.x0, st.x1, l.factor, st.storey, l.factor === 1 ? shift : 0));
      const floor = st.floor ? FLOORS[st.floor] : place.floor;
      for (const f of floors) {
        const x0 = Math.max(st.x0, f.x);
        const x1 = Math.min(st.x1, f.x + f.w);
        if (x1 > x0) this.addStrip(floor, FLOOR_Y, 5, x0, x1, 1, st.storey);
      }
    }
    // What shows in the gaps between floors.
    for (let i = 0; i + 1 < floors.length; i++) {
      const left = floors[i]!.x + floors[i]!.w;
      const gap = floors[i + 1]!.x - left;
      if (gap <= 0) continue;
      scene.add
        .image(left, FLOOR_Y, gap <= 40 ? 'pit-manhole' : 'pit-trench')
        .setOrigin(0, 0)
        .setDisplaySize(gap, VIEW - FLOOR_Y)
        .setDepth(4.5);
    }
    // Past the lift the corridor is closed off by a plain wall, until he has ridden down.
    const upstairs = stretches.filter((s) => s.storey === 0).reduce((far, s) => Math.max(far, s.x1), -Infinity);
    if (Number.isFinite(upstairs)) {
      const wall = scene.add.tileSprite(0, 0, VIEW, VIEW, 'objects', 'end-wall').setOrigin(0, 0).setDepth(20);
      this.strips.push({ sprite: wall, key: 'end-wall', x0: upstairs, x1: Infinity, factor: 1, storey: 0, shift: 0 });
    }
  }

  private addStrip(key: string, y: number, depth: number, x0: number, x1: number, factor: number, storey?: 0 | 1, shift = 0): void {
    // The same picture carrying straight on from the strip before it is one strip, not two.
    const before = this.strips.find((s) => s.key === key && s.x1 === x0 && s.factor === factor && s.storey === storey && s.shift === shift && s.sprite.y === y && s.sprite.depth === depth);
    if (before) {
      before.x1 = x1;
      return;
    }
    const height = this.scene.textures.get(key).getSourceImage().height;
    const sprite = this.scene.add.tileSprite(0, y, VIEW, height, key).setOrigin(0, 0).setDepth(depth);
    this.strips.push({ sprite, key, x0, x1, factor, storey, shift });
  }

  /** One place going on for ever, for the title screen and the menus. */
  static endless(scene: Phaser.Scene, place: PlaceName): Backdrop {
    const floor: Solid = { x: -1e6, y: 204, w: 2e6, h: 100, name: 'floor' };
    const level: Level = { id: '', width: 0, height: VIEW, spawn: { x: 0, y: 204 }, solids: [floor], hazards: [], pickups: [], checkpoints: [], finishX: 0, parTime: 0, marks: {}, scenery: [] };
    return new Backdrop(scene, level, [{ place, x0: -Infinity, x1: Infinity }]);
  }

  setStorey(storey: 0 | 1): void {
    this.storey = storey;
  }

  /** Call every frame with the left edge of the view. */
  update(camX: number): void {
    for (const s of this.strips) {
      const left = Math.max(camX, s.x0);
      const right = Math.min(camX + VIEW, s.x1);
      const shown = right > left && (s.storey === undefined || s.storey === this.storey);
      s.sprite.setVisible(shown);
      if (!shown) continue;
      s.sprite.setPosition(left, s.sprite.y);
      s.sprite.setSize(right - left, s.sprite.height);
      // The picture's column under world x is x - (1 - factor) * camX, wherever the window sits.
      s.sprite.tilePositionX = left - (1 - s.factor) * camX + s.shift;
    }
  }
}

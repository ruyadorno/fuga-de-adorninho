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
  'street-floor',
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
}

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
    floor: 'street-floor',
  },
  avenue: {
    layers: [
      { key: 'sky', y: 0, factor: 0.05 },
      { key: 'skyline', y: 22, factor: 0.15 },
      { key: 'street-mid', y: 30, factor: 0.35 },
      { key: 'avenue-facade', y: 0, factor: 1 },
    ],
    floor: 'street-floor',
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
}

interface Strip {
  sprite: Phaser.GameObjects.TileSprite;
  x0: number;
  x1: number;
  factor: number;
  storey?: 0 | 1;
}

/** A scenery point named "place:street" starts that backdrop at its x. */
const PLACE_PREFIX = 'place:';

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
  return cuts.map((c, i) => {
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
      place.layers.forEach((l, i) => this.addStrip(l.key, l.y, i, st.x0, st.x1, l.factor, st.storey));
      for (const f of floors) {
        const x0 = Math.max(st.x0, f.x);
        const x1 = Math.min(st.x1, f.x + f.w);
        if (x1 > x0) this.addStrip(place.floor, FLOOR_Y, 5, x0, x1, 1, st.storey);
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
      this.strips.push({ sprite: wall, x0: upstairs, x1: Infinity, factor: 1, storey: 0 });
    }
  }

  private addStrip(key: string, y: number, depth: number, x0: number, x1: number, factor: number, storey?: 0 | 1): void {
    const height = this.scene.textures.get(key).getSourceImage().height;
    const sprite = this.scene.add.tileSprite(0, y, VIEW, height, key).setOrigin(0, 0).setDepth(depth);
    this.strips.push({ sprite, x0, x1, factor, storey });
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
      s.sprite.tilePositionX = left - (1 - s.factor) * camX;
    }
  }
}

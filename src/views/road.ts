import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Hazard } from '../game/hazards';
import type { Sim } from '../game/sim';
import type { Vehicle } from '../game/traffic';
import { ROAD, TUNING } from '../tuning';
import ROADS from './road.json';

/** The road is painted twice: under a full moon, and at first light. */
export type Light = 'night' | 'dawn';
export const LIGHTS: readonly Light[] = ['night', 'dawn'];

/** The pictures of the road's scenery, as painted by tools/art/build_road.py. */
export function roadLayerKeys(light: Light): string[] {
  return ROADS.layers.map((l) => `road-${light}-${l.name}`);
}

export function vehicleAtlas(light: Light): string {
  return `vehicles-${light}`;
}

/** The sheet of what lives on the road: birds, litter, signs, the boss's lorry. */
export function thingAtlas(light: Light): string {
  return `road-things-${light}`;
}

/** Whether the atlas has that paint job of that kind of vehicle. */
export function hasVehicle(kind: string, paint: string): boolean {
  return (ROADS.paints as Record<string, string[]>)[kind]?.includes(paint) === true;
}

/**
 * What is drawn in front of what on the road. The far lane is behind the near one, and
 * Adorninho is drawn with the lane he is in: in the far lane a passing lorry hides him.
 */
export const ROAD_DEPTH = { glowFar: 5.6, far: 6, farPickup: 6.5, farHero: 6.8, glowNear: 7.6, near: 8, nearPickup: 9, nearHero: 10, marker: 11 } as const;

/** The depth for something in a lane: the corridor between the lanes sits between them. */
export function laneDepth(lane: number): number {
  return lane >= 1 ? ROAD_DEPTH.far : lane > 0 ? 7.2 : ROAD_DEPTH.near;
}

/** The depth for Adorninho, by the lane of the roof he is on or coming down to. */
export function heroDepth(lane: number): number {
  return lane >= 1 ? ROAD_DEPTH.farHero : lane > 0 ? 7.4 : ROAD_DEPTH.nearHero;
}

interface Car {
  v: Vehicle;
  body: Phaser.GameObjects.Image;
  shade: Phaser.GameObjects.Rectangle;
  pool?: Phaser.GameObjects.Image;
  flare?: Phaser.GameObjects.Image;
  brake?: Phaser.GameObjects.Image;
  /** The indicator, front and back, for a vehicle that leaves at an exit. */
  blink?: Phaser.GameObjects.Arc[];
  roofs: Phaser.GameObjects.Rectangle[];
  /** It is flashing red now: the lorry is leaning on it. */
  red?: boolean;
}

/** The pictures of the things that have two, and how many times a second they change. */
const FLAP: Record<string, [string, string, number]> = {
  owl: ['suindara-0', 'suindara-1', 3],
  bat: ['bat-0', 'bat-1', 9],
  tyre: ['tyre-0', 'tyre-1', 12],
  quero: ['quero-quero-0', 'quero-quero-1', 10],
};
/** Things whose picture has another name than they do. */
const PICTURE: Record<string, string> = { 'caramelo-bed': 'caramelo' };
/** What the boss throws from his lorry is the same tyre and the same spanner as on the road. */
const THROWN = 'thrown-';
/** The boss's lorry is a vehicle whose pictures are on the sheet of things, one for each thing he is doing. */
export const BOSS_LORRY = 'boss-truck';
/** Things that are part of their vehicle's picture already, and have none of their own. */
const UNSEEN = ['bikes', 'gas'];
/** Where the underside of something that crosses the road is drawn: over the far lane, and over the near one. */
const CROSS_TOP = 84;

/** One thing of the road on screen. */
class ThingView {
  private img?: Phaser.GameObjects.Image;
  private post?: Phaser.GameObjects.Rectangle | Phaser.GameObjects.Image;
  private sign?: Phaser.GameObjects.Image;
  private dots: Phaser.GameObjects.Arc[] = [];
  private kind: string;
  private thrown: boolean;

  constructor(
    scene: Phaser.Scene,
    h: Hazard,
    atlas: string,
    private order: number,
  ) {
    this.thrown = h.kind.name.startsWith(THROWN);
    this.kind = this.thrown ? h.kind.name.slice(THROWN.length) : h.kind.name;
    const name = this.kind;
    if (UNSEEN.includes(name)) return;
    if (name === 'fireflies') {
      for (let i = 0; i < 6; i++) this.dots.push(scene.add.circle(0, 0, 1, 0xe8ff7a).setVisible(false));
      return;
    }
    const frame = name === 'sign' ? `sign-${String(h.def.props?.text ?? 'saida')}` : (FLAP[name]?.[0] ?? PICTURE[name] ?? name);
    this.img = scene.add.image(0, 0, atlas, frame).setOrigin(0.5, 1).setVisible(false);
    if (name === 'bridge') this.post = scene.add.rectangle(0, CROSS_TOP + 36, 8, 62, 0x6a6876).setOrigin(0.5, 0).setDepth(5.5).setVisible(false);
    // The canopy of a toll plaza stands on its booth, on the far verge.
    if (name === 'toll') this.post = scene.add.image(0, CROSS_TOP + 36, atlas, 'toll-booth').setOrigin(0.5, 0).setDepth(5.5).setVisible(false);
    if (name === 'bridge' || name === 'bunting' || name === 'toll') this.sign = scene.add.image(0, 0, atlas, 'warn').setDepth(45).setVisible(false);
  }

  /** `back` is how many seconds before the Sim's last step the frame shows. */
  sync(h: Hazard, clock: number, back: number, camX: number, sim: Sim): void {
    const live = h.data.live === 1;
    const name = this.kind;
    const v = sim.traffic!.vehicles[Number(h.def.props?.on ?? -1)];
    // Its speed over the road, to draw it where it was when the frame was.
    const crossing = name === 'bridge' || name === 'bunting' || name === 'toll' || name === 'sign';
    const speed = crossing ? -sim.traffic!.def.roadSpeed : (v?.v ?? 0) + (typeof h.def.props?.v === 'number' ? h.def.props.v : 0);
    const x = h.x - speed * back;
    if (this.dots.length) {
      this.dots.forEach((d, i) => {
        const t = clock * (1.1 + i * 0.23) + i * 2.1;
        d.setPosition(x + 14 + Math.sin(t) * 13, h.y - 12 + Math.cos(t * 1.7) * 10)
          .setDepth(laneDepth(h.data.lane ?? 0) + 0.45)
          .setAlpha(0.45 + 0.55 * Math.abs(Math.sin(t * 2.3)))
          .setVisible(live);
      });
      return;
    }
    const img = this.img;
    if (!img) return;
    const seen = live && x > camX - 60 && x < camX + VIEW + 60;
    if (crossing) {
      img.setVisible(seen);
      this.post?.setVisible(seen);
      // The warning comes first: it blinks in the corner he is about to need.
      const warn = h.data.warn ?? 0;
      this.sign?.setVisible(warn > 0 && Math.sin(clock * 22) > -0.3).setPosition(camX + VIEW - 16, 34);
      if (!seen) return;
      if (name === 'sign') img.setPosition(Math.round(x), 183).setDepth(5.3);
      else img.setPosition(Math.round(x + h.kind.w / 2), CROSS_TOP + 40).setDepth(46);
      this.post?.setPosition(Math.round(x + h.kind.w / 2), CROSS_TOP + 36);
      return;
    }
    img.setVisible(seen);
    if (!seen) return;
    const flap = FLAP[name];
    let frame = 0;
    if (flap) frame = Math.floor(clock * flap[2] + this.order) % 2;
    if (name === 'quero') frame = h.data.stage === 1 ? frame : 1;
    if (flap) img.setFrame(flap[frame]!);
    const lane = v?.def.lane ?? 0;
    // What he throws leaves his hand on our side of the lorry, and stays in front of it.
    img.setPosition(Math.round(x + h.kind.w / 2), Math.round(h.y) + 1).setDepth(this.thrown ? ROAD_DEPTH.near + 0.5 : laneDepth(lane) + 0.5);
    if (name === 'can' || name === 'spanner') img.setRotation(-clock * 9).setOrigin(0.5, 0.5).setY(Math.round(h.y - h.kind.h / 2));
    if (name === 'pizza' || name === 'bag') img.setRotation(Math.sin(clock * 5 + this.order) * 0.12);
  }

  destroy(): void {
    this.img?.destroy();
    this.post?.destroy();
    this.sign?.destroy();
    for (const d of this.dots) d.destroy();
  }
}

/**
 * The road of Scenario 2 on screen: the land going by in layers behind it, and the
 * traffic of the phase in its two lanes. It only draws what the Sim says.
 */
export class RoadView {
  private strips: Array<{ sprite: Phaser.GameObjects.TileSprite; factor: number; w: number }> = [];
  private cars: Car[] = [];
  private marker: Phaser.GameObjects.Triangle;
  private things: ThingView[] = [];
  private scene: Phaser.Scene;
  private cue: Phaser.GameObjects.Image;

  constructor(
    scene: Phaser.Scene,
    private sim: Sim,
    readonly light: Light,
    debug = false,
  ) {
    this.scene = scene;
    ROADS.layers.forEach((l, i) => {
      const sprite = scene.add.tileSprite(0, l.y, VIEW, l.h, `road-${light}-${l.name}`).setOrigin(0, 0).setDepth(i * 0.5);
      this.strips.push({ sprite, factor: l.factor, w: l.w });
    });
    const atlas = vehicleAtlas(light);
    for (const v of sim.traffic!.vehicles) {
      const depth = laneDepth(v.def.lane);
      const glow = depth - 0.4;
      const car: Car = {
        v,
        shade: scene.add.rectangle(0, v.road - 2, v.kind.w - 6, 6, 0x0a0c22, 0.45).setOrigin(0, 0).setDepth(glow),
        body: scene.add.image(0, v.road + 1, v.def.kind === BOSS_LORRY ? thingAtlas(light) : atlas, `${v.def.kind}:${v.def.paint}`).setOrigin(0, 1).setDepth(depth + v.index * 0.0001),
        roofs: [],
      };
      if (v.kind.head) {
        car.pool = scene.add.image(0, v.road - 6, atlas, 'glow-head').setOrigin(0, 0).setDepth(glow);
        car.flare = scene.add.image(0, v.road + 1 - v.kind.h + v.kind.head[1], atlas, 'glow-flare').setDepth(depth + 0.2);
      }
      if (v.kind.tail) car.brake = scene.add.image(0, v.road + 1 - v.kind.h + v.kind.tail[1], atlas, 'glow-brake').setDepth(depth + 0.2).setVisible(false);
      if (v.def.exit !== undefined && v.kind.head && v.kind.tail) {
        car.blink = [v.kind.head, v.kind.tail].map(() => scene.add.circle(0, 0, 2.5, 0xffa21a).setStrokeStyle(1, 0x140c2c).setDepth(ROAD_DEPTH.marker).setVisible(false));
      }
      if (debug) car.roofs = v.solids.map((s) => scene.add.rectangle(0, s.y, s.w, 2, 0x00ff88, 0.8).setOrigin(0, 0).setDepth(40));
      this.cars.push(car);
    }
    this.marker = scene.add.triangle(0, 0, 0, 0, 9, 0, 4.5, 7, 0xffd23a).setStrokeStyle(1, 0x140c2c).setDepth(ROAD_DEPTH.marker).setVisible(false);
    this.cue = scene.add.image(0, 0, atlas, 'glow-flare').setDepth(ROAD_DEPTH.marker).setVisible(false);
  }

  /** Changes the picture of a vehicle that has more than one: the boss's lorry. */
  paint(index: number, paint: string): void {
    const car = this.cars[index];
    if (car) car.body.setFrame(`${car.v.def.kind}:${paint}`);
  }

  /**
   * Call every frame. camX is the left edge of the view, and `back` how many seconds
   * before the Sim's last step this frame shows, so that the traffic is drawn at the
   * same moment as Adorninho.
   */
  update(camX: number, back: number, heroX: number, heroY: number): void {
    const traffic = this.sim.traffic!;
    const clock = this.sim.clock - back;
    const scroll = camX + traffic.def.roadSpeed * clock;
    for (const s of this.strips) {
      s.sprite.x = camX;
      s.sprite.tilePositionX = Math.round((scroll * s.factor) % s.w);
    }
    let hiddenBy: Car | undefined;
    let coming: Vehicle | undefined;
    const p = this.sim.player;
    for (const car of this.cars) {
      const v = car.v;
      const x = v.x - v.v * back;
      const shown = !v.away && x + v.kind.w > camX - 70 && x < camX + VIEW + 10;
      // Something fast coming up from behind, still out of sight: its headlights flash at the edge.
      if (!shown && !v.away && v.def.keys?.length && x + v.kind.w <= camX - 70 && x + v.kind.w > camX - 70 - ROAD.overtakeCue && v.v > traffic.def.pace + 20) coming = v;
      car.blink?.forEach((b) => b.setVisible(false));
      car.body.setVisible(shown);
      car.shade.setVisible(shown);
      car.pool?.setVisible(shown);
      car.flare?.setVisible(shown);
      car.brake?.setVisible(shown && v.braking);
      if (!shown) continue;
      const wobble = v.steppedAt !== undefined && !v.gone ? Math.sin(clock * 60) * 0.6 : 0;
      // On its way off at an exit it comes toward the verge, which is toward us.
      const road = v.road + Math.round(v.drop);
      // A rider who has had enough rears up; a coach the lorry leans on rocks, and tips once it is pushed off.
      const tilt = v.gone ? (v.kind.shy !== undefined ? -0.12 : 0.025) : v.rock ? Math.sin(clock * 26) * 0.007 : 0;
      car.body.setPosition(Math.round(x), road + 1 + wobble).setRotation(tilt);
      const red = v.rock === true && (clock * 5) % 1 < 0.65;
      if (red !== car.red) car.body.setTint(red ? 0xff7468 : 0xffffff);
      car.red = red;
      if (v.drop > 0) car.body.setDepth(ROAD_DEPTH.marker - 0.5);
      else if (v.def.exit !== undefined) car.body.setDepth(laneDepth(v.def.lane) + v.index * 0.0001);
      car.shade.setPosition(Math.round(x) + 3, road - 2);
      if (v.kind.head) {
        car.pool!.setPosition(Math.round(x) + v.kind.head[0] + 3, road - 6);
        car.flare!.setPosition(Math.round(x) + v.kind.head[0], road + 1 - v.kind.h + v.kind.head[1]);
      }
      if (v.kind.tail) car.brake!.setPosition(Math.round(x) + v.kind.tail[0], road + 1 - v.kind.h + v.kind.tail[1]);
      // A vehicle that a fight drives off the road gets its indicator the first time it blinks.
      if (!car.blink && v.indicator && v.kind.head && v.kind.tail) {
        car.blink = [v.kind.head, v.kind.tail].map(() => this.scene.add.circle(0, 0, 2.5, 0xffa21a).setStrokeStyle(1, 0x140c2c).setDepth(ROAD_DEPTH.marker).setVisible(false));
      }
      if (car.blink && v.indicator) {
        const lit = Math.sin(clock * 16) > 0;
        car.blink[0]!.setPosition(Math.round(x) + v.kind.head![0] - 2, road + 1 - v.kind.h + v.kind.head![1] + 3).setVisible(lit);
        car.blink[1]!.setPosition(Math.round(x) + v.kind.tail![0] + 1, road + 1 - v.kind.h + v.kind.tail![1] + 3).setVisible(lit);
      }
      car.roofs.forEach((r, i) => r.setPosition(v.solids[i]!.x - v.v * back, v.solids[i]!.y).setVisible(!v.gone));
      // Something in a nearer lane that covers him from head to foot.
      if (v.def.lane < p.lane && !v.gone && v.drop === 0 && heroX - TUNING.bodyHalfWidth >= x + 2 && heroX + TUNING.bodyHalfWidth <= x + v.kind.w - 2 && heroY - TUNING.standHeight >= v.road - v.kind.h + 3) hiddenBy = car;
    }
    if (hiddenBy && this.sim.status === 'running') {
      const top = hiddenBy.v.road + 1 - hiddenBy.v.kind.h;
      this.marker.setPosition(Math.round(heroX), top - 7 + Math.sin(clock * 9) * 1.5).setVisible(true);
    } else {
      this.marker.setVisible(false);
    }
    if (coming && Math.sin(clock * 20) > 0) {
      this.cue.setPosition(camX + 6, coming.road + 1 - coming.kind.h + (coming.kind.head?.[1] ?? 20)).setVisible(true);
    } else {
      this.cue.setVisible(false);
    }

    // What lives on the road. After a fall the Sim makes them all again, in the same order.
    const hazards = this.sim.hazards;
    while (this.things.length > hazards.length) this.things.pop()!.destroy();
    hazards.forEach((h, i) => {
      if (!this.things[i]) this.things[i] = new ThingView(this.scene, h, thingAtlas(this.light), i);
      this.things[i]!.sync(h, clock, back, camX, this.sim);
    });
  }
}

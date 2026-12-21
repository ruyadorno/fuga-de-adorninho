import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Sim } from '../game/sim';
import type { Vehicle } from '../game/traffic';
import { TUNING } from '../tuning';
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
  roofs: Phaser.GameObjects.Rectangle[];
}

/** How long a rider takes to swerve out of the picture once he has had enough. */
const SWERVE = 0.5;

/**
 * The road of Scenario 2 on screen: the land going by in layers behind it, and the
 * traffic of the phase in its two lanes. It only draws what the Sim says.
 */
export class RoadView {
  private strips: Array<{ sprite: Phaser.GameObjects.TileSprite; factor: number; w: number }> = [];
  private cars: Car[] = [];
  private marker: Phaser.GameObjects.Triangle;

  constructor(
    scene: Phaser.Scene,
    private sim: Sim,
    readonly light: Light,
    debug = false,
  ) {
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
        body: scene.add.image(0, v.road + 1, atlas, `${v.def.kind}:${v.def.paint}`).setOrigin(0, 1).setDepth(depth + v.index * 0.0001),
        roofs: [],
      };
      if (v.kind.head) {
        car.pool = scene.add.image(0, v.road - 6, atlas, 'glow-head').setOrigin(0, 0).setDepth(glow);
        car.flare = scene.add.image(0, v.road + 1 - v.kind.h + v.kind.head[1], atlas, 'glow-flare').setDepth(depth + 0.2);
      }
      if (v.kind.tail) car.brake = scene.add.image(0, v.road + 1 - v.kind.h + v.kind.tail[1], atlas, 'glow-brake').setDepth(depth + 0.2).setVisible(false);
      if (debug) car.roofs = v.solids.map((s) => scene.add.rectangle(0, s.y, s.w, 2, 0x00ff88, 0.8).setOrigin(0, 0).setDepth(40));
      this.cars.push(car);
    }
    this.marker = scene.add.triangle(0, 0, 0, 0, 9, 0, 4.5, 7, 0xffd23a).setStrokeStyle(1, 0x140c2c).setDepth(ROAD_DEPTH.marker).setVisible(false);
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
    const p = this.sim.player;
    for (const car of this.cars) {
      const v = car.v;
      let x = v.x - v.v * back;
      let lift = 0;
      let alpha = 1;
      if (v.gone) {
        // He has had enough: he pulls out, over to the far side, and is gone.
        const u = Math.min(1, (clock - v.steppedAt! - v.kind.shy!) / SWERVE);
        x += 40 * u * u;
        lift = 10 * u;
        alpha = 1 - u;
      }
      const shown = alpha > 0 && x + v.kind.w > camX - 70 && x < camX + VIEW + 10;
      car.body.setVisible(shown);
      car.shade.setVisible(shown);
      car.pool?.setVisible(shown);
      car.flare?.setVisible(shown);
      car.brake?.setVisible(shown && v.braking);
      if (!shown) continue;
      const wobble = v.steppedAt !== undefined && !v.gone ? Math.sin(clock * 60) * 0.6 : 0;
      car.body.setPosition(Math.round(x), v.road + 1 - lift + wobble).setAlpha(alpha);
      car.shade.setPosition(Math.round(x) + 3, v.road - 2 - lift).setAlpha(alpha);
      if (v.kind.head) {
        car.pool!.setPosition(Math.round(x) + v.kind.head[0] + 3, v.road - 6 - lift).setAlpha(alpha);
        car.flare!.setPosition(Math.round(x) + v.kind.head[0], v.road + 1 - v.kind.h + v.kind.head[1] - lift).setAlpha(alpha);
      }
      if (v.kind.tail) car.brake!.setPosition(Math.round(x) + v.kind.tail[0], v.road + 1 - v.kind.h + v.kind.tail[1] - lift);
      car.roofs.forEach((r, i) => r.setPosition(v.solids[i]!.x - v.v * back, v.solids[i]!.y).setVisible(!v.gone));
      // Something in a nearer lane that covers him from head to foot.
      if (v.def.lane < p.lane && !v.gone && heroX - TUNING.bodyHalfWidth >= x + 2 && heroX + TUNING.bodyHalfWidth <= x + v.kind.w - 2 && heroY - TUNING.standHeight >= v.road - v.kind.h + 3) hiddenBy = car;
    }
    if (hiddenBy && this.sim.status === 'running') {
      const top = hiddenBy.v.road + 1 - hiddenBy.v.kind.h;
      this.marker.setPosition(Math.round(heroX), top - 7 + Math.sin(clock * 9) * 1.5).setVisible(true);
    } else {
      this.marker.setVisible(false);
    }
  }
}

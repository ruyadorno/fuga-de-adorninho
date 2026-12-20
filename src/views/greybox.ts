import type Phaser from 'phaser';
import type { Hazard } from '../game/hazards';
import type { Pickup } from '../game/sim';

/** What the scene needs from anything that draws a game thing. */
export interface View {
  sync(): void;
  destroy(): void;
}

const ANSWER_COLOUR = { jump: 0xd9534f, duck: 0x9b59b6, sprint: 0xe0a81c, 'sprint-jump': 0xe67e22 } as const;

/** Placeholder art: draws an obstacle's hurt boxes as flat rectangles. */
export function greyBoxHazard(scene: Phaser.Scene, h: Hazard): View {
  const g = scene.add.graphics().setDepth(5);
  return {
    sync() {
      g.clear();
      g.fillStyle(ANSWER_COLOUR[h.kind.answer], h.spent ? 0.35 : 1);
      for (const b of h.kind.hurt(h)) g.fillRect(b.x, b.y, b.w, b.h);
    },
    destroy: () => g.destroy(),
  };
}

export function greyBoxPickup(scene: Phaser.Scene, p: Pickup): View {
  const flower = p.def.kind === 'hibiscus';
  const c = scene.add.circle(p.def.x, p.def.y, flower ? 7 : 4, flower ? 0xff5fa2 : 0xffd23f).setDepth(6);
  if (flower) c.setStrokeStyle(1.5, 0xffffff);
  return {
    sync: () => c.setVisible(!p.taken),
    destroy: () => c.destroy(),
  };
}

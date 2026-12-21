import type Phaser from 'phaser';
import type { Hazard } from '../game/hazards';
import type { Pickup } from '../game/sim';

/** What the scene needs from anything that draws a game thing. */
export interface View {
  sync(): void;
  destroy(): void;
}

const ANSWER_COLOUR = { jump: 0xd9534f, duck: 0x9b59b6, sprint: 0xe0a81c, 'sprint-jump': 0xe67e22, stomp: 0x2ecc71, avoid: 0xc0392b, none: 0x7f8c8d } as const;

/** Placeholder art: draws an obstacle's hurt boxes as flat rectangles. */
export function greyBoxHazard(scene: Phaser.Scene, h: Hazard): View {
  const g = scene.add.graphics().setDepth(5);
  return {
    sync() {
      g.clear();
      g.lineStyle(1, ANSWER_COLOUR[h.kind.answer], 0.5);
      g.strokeRect(h.x, h.y - h.kind.h, h.kind.w, h.kind.h);
      g.fillStyle(ANSWER_COLOUR[h.kind.answer], h.spent ? 0.35 : 1);
      for (const b of h.kind.hurt(h)) g.fillRect(b.x, b.y, b.w, b.h);
      // gates: show how far the door has closed
      const progress = h.data.progress;
      if (progress !== undefined && progress < 1) {
        g.fillStyle(ANSWER_COLOUR[h.kind.answer], 0.5);
        g.fillRect(h.x + h.kind.w / 2 - 3, h.y - h.kind.h, 6, h.kind.h * progress);
      }
    },
    destroy: () => g.destroy(),
  };
}

export function greyBoxPickup(scene: Phaser.Scene, p: Pickup): View {
  const flower = p.def.kind === 'hibiscus';
  const c = scene.add.circle(p.x, p.y, flower ? 7 : 4, flower ? 0xff5fa2 : 0xffd23f).setDepth(6);
  if (flower) c.setStrokeStyle(1.5, 0xffffff);
  return {
    sync: () => c.setVisible(!p.taken),
    destroy: () => c.destroy(),
  };
}

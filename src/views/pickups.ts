import type Phaser from 'phaser';
import type { Pickup } from '../game/sim';
import type { View } from './greybox';
import { DEPTH } from './objects';

/** How each pickup moves: bob speed and height, and how big it pops when taken. */
const STYLE = {
  pao: { texture: 'pao', bob: 4.5, rise: 1, pop: 1.4, ms: 220 },
  hibiscus: { texture: 'hibiscus', bob: 3, rise: 2, pop: 1.8, ms: 420 },
  life: { texture: 'life', bob: 2.4, rise: 2.5, pop: 2.2, ms: 520 },
} as const;

/**
 * A pão de queijo, a hibiscus or an extra life: bobs gently, and pops when taken.
 * `shift` is how far to draw it from where the Sim has it, for the ones that ride on traffic.
 */
export function pickupView(scene: Phaser.Scene, p: Pickup, index: number, depth: number = DEPTH.pickup, shift?: () => number): View {
  const kind = p.def.kind;
  const st = STYLE[kind];
  const img = scene.add.image(p.x, p.y, st.texture).setDepth(depth);
  let wasTaken = p.taken;
  img.setVisible(!p.taken);
  return {
    sync() {
      if (p.taken !== wasTaken) {
        wasTaken = p.taken;
        if (p.taken) {
          scene.tweens.add({ targets: img, y: p.y - 14, alpha: 0, scale: st.pop, duration: st.ms, ease: 'Quad.easeOut', onComplete: () => img.setVisible(false) });
        } else {
          scene.tweens.killTweensOf(img);
          img.setVisible(true).setAlpha(1).setScale(1);
        }
      }
      if (!p.taken) {
        const t = scene.time.now / 1000;
        img.x = p.x + (shift ? shift() : 0);
        img.y = p.y + Math.sin(t * st.bob + index * 0.9) * st.rise;
        if (kind === 'hibiscus') img.rotation = Math.sin(t * 2 + index) * 0.12;
        if (kind === 'life') img.setScale(1 + Math.sin(t * 5) * 0.06);
      }
    },
    destroy: () => img.destroy(),
  };
}

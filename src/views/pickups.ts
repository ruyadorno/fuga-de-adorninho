import type Phaser from 'phaser';
import type { Pickup } from '../game/sim';
import type { View } from './greybox';

/** A pão de queijo or a hibiscus: bobs gently, and pops when taken. */
export function pickupView(scene: Phaser.Scene, p: Pickup, index: number): View {
  const flower = p.def.kind === 'hibiscus';
  const img = scene.add.image(p.def.x, p.def.y, flower ? 'hibiscus' : 'pao').setDepth(6);
  let wasTaken = p.taken;
  img.setVisible(!p.taken);
  return {
    sync() {
      if (p.taken !== wasTaken) {
        wasTaken = p.taken;
        if (p.taken) {
          scene.tweens.add({ targets: img, y: p.def.y - 14, alpha: 0, scale: flower ? 1.8 : 1.4, duration: flower ? 420 : 220, ease: 'Quad.easeOut', onComplete: () => img.setVisible(false) });
        } else {
          scene.tweens.killTweensOf(img);
          img.setVisible(true).setAlpha(1).setScale(1);
        }
      }
      if (!p.taken) {
        const t = scene.time.now / 1000;
        img.y = p.def.y + Math.sin(t * (flower ? 3 : 4.5) + index * 0.9) * (flower ? 2 : 1);
        if (flower) img.rotation = Math.sin(t * 2 + index) * 0.12;
      }
    },
    destroy: () => img.destroy(),
  };
}

import type Phaser from 'phaser';
import { VIEW } from '../config';
import type { Intent } from '../input/intents';

/** The colours of the three buttons on the frame, for hints that point at them. */
export const CHIP: Readonly<Record<Intent, number>> = { sprint: 0x3f7fe8, duck: 0xf0b428, jump: 0x2fb45a };

export const INK = { white: 0xffffff, yellow: 0xffd23a, dim: 0x9aa0c8, dark: 0x140c2c, pink: 0xff7ab0 } as const;

type Movable = Phaser.GameObjects.GameObject & { x: number; setDepth(d: number): unknown };

/**
 * Things drawn on top of a scrolling scene: panels, hints, counters. They are placed
 * in view coordinates (0 to 240) and follow() keeps them there as the camera moves.
 */
export class Layer {
  private items: Array<{ obj: Movable; x: number }> = [];

  constructor(
    readonly scene: Phaser.Scene,
    readonly depth = 50,
  ) {}

  add<T extends Movable>(obj: T, depth = this.depth): T {
    obj.setDepth(depth);
    this.items.push({ obj, x: obj.x });
    return obj;
  }

  /** Moves an item to a new place in the view. */
  setX(obj: Movable, x: number): void {
    const item = this.items.find((i) => i.obj === obj);
    if (item) item.x = x;
  }

  follow(camX: number): void {
    for (const i of this.items) i.obj.x = camX + i.x;
  }

  /** Shows or hides everything on it at once. Whoever shows only some of it says so again afterwards. */
  setVisible(on: boolean): void {
    for (const i of this.items) (i.obj as Movable & { setVisible(v: boolean): unknown }).setVisible(on);
  }

  destroy(): void {
    for (const i of this.items) i.obj.destroy();
    this.items = [];
  }

  text(x: number, y: number, s: string, tint: number = INK.white, font: 'arcade' | 'tiny' = 'arcade', originX = 0.5): Phaser.GameObjects.BitmapText {
    return this.add(this.scene.add.bitmapText(x, y, font, s).setOrigin(originX, 0).setTint(tint));
  }

  /** A dark box with a light edge. */
  panel(x: number, y: number, w: number, h: number, alpha = 0.94): void {
    this.add(this.scene.add.rectangle(x, y, w, h, INK.dark, alpha).setOrigin(0, 0), this.depth - 0.3);
    const edge = this.scene.add.rectangle(x + 1, y + 1, w - 2, h - 2).setOrigin(0, 0).setStrokeStyle(1, 0x8a7ad8, 1);
    this.add(edge, this.depth - 0.2);
  }

  /** Dims the whole view. */
  shade(alpha: number): Phaser.GameObjects.Rectangle {
    return this.add(this.scene.add.rectangle(0, 0, VIEW, VIEW, 0x0a0618, alpha).setOrigin(0, 0), this.depth - 0.5);
  }

  /**
   * A row of hints along the bottom: coloured chips that match the buttons on the
   * frame, each followed by what the button does here.
   */
  legend(items: Array<{ intents: Intent[]; text: string }>, y = VIEW - 13): void {
    this.add(this.scene.add.rectangle(0, y - 4, VIEW, 15, 0x0a0618, 0.7).setOrigin(0, 0), this.depth - 0.1);
    const parts: Array<{ width: number; build: (x: number) => void }> = [];
    for (const item of items) {
      const label = this.scene.add.bitmapText(0, y, 'tiny', item.text).setTint(INK.white);
      const chips = item.intents.length * 8;
      parts.push({
        width: chips + 2 + label.width,
        build: (x) => {
          item.intents.forEach((intent, i) => {
            this.add(this.scene.add.rectangle(x + i * 8, y + 1, 6, 6, CHIP[intent]).setOrigin(0, 0).setStrokeStyle(1, 0xffffff, 0.5));
          });
          label.x = x + chips + 2;
          this.add(label);
        },
      });
    }
    const gap = 12;
    const total = parts.reduce((sum, p) => sum + p.width, 0) + gap * (parts.length - 1);
    let x = Math.round((VIEW - total) / 2);
    for (const p of parts) {
      p.build(x);
      x += p.width + gap;
    }
  }
}

import Phaser from 'phaser';
import { VIEW } from './config';

/**
 * The play view is a square of VIEW x VIEW game pixels. The canvas is drawn at
 * the real device resolution of its container and each scene's camera zooms in,
 * so Phaser's smooth pixel art mode keeps the big pixels crisp at any width.
 */
export function viewSizeInDevicePixels(parent: HTMLElement): number {
  const dpr = window.devicePixelRatio || 1;
  const css = Math.min(parent.clientWidth, parent.clientHeight);
  return Math.max(VIEW, Math.round(css * dpr));
}

/** Keeps the canvas matched to its container. Call once, after the game is made. */
export function watchViewSize(game: Phaser.Game, parent: HTMLElement): void {
  const apply = (): void => {
    const dpr = window.devicePixelRatio || 1;
    const size = viewSizeInDevicePixels(parent);
    if (game.scale.width !== size || game.scale.zoom !== 1 / dpr) {
      game.scale.setZoom(1 / dpr);
      game.scale.resize(size, size);
    }
  };
  new ResizeObserver(apply).observe(parent);
  window.addEventListener('resize', apply);
}

/**
 * Camera scroll that puts a world point at the top left corner of the view.
 * A zoomed camera scales around the centre of the canvas, so the scroll is
 * offset by half the difference between the canvas size and the VIEW.
 */
export function scrollFor(canvasSize: number, worldLeft: number, worldTop = 0): { x: number; y: number } {
  const half = (canvasSize - VIEW) / 2;
  return { x: worldLeft - half, y: worldTop - half };
}

/**
 * A camera wrapper that always shows a VIEW x VIEW window of the world, whatever
 * the canvas size. Scenes move the window with lookAt() in game pixels.
 */
export class ViewCamera {
  readonly cam: Phaser.Cameras.Scene2D.Camera;
  private left = 0;
  private top = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.cam = scene.cameras.main;
    const fit = (): void => this.apply();
    fit();
    scene.scale.on(Phaser.Scale.Events.RESIZE, fit);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, fit));
  }

  /** Puts the world point (left, top) at the top left corner of the view. */
  lookAt(left: number, top = 0): void {
    this.left = left;
    this.top = top;
    this.apply();
  }

  get x(): number {
    return this.left;
  }

  get y(): number {
    return this.top;
  }

  setBackgroundColor(colour: string): this {
    this.cam.setBackgroundColor(colour);
    return this;
  }

  private apply(): void {
    const size = this.scene.scale.width;
    this.cam.setZoom(size / VIEW);
    const s = scrollFor(size, this.left, this.top);
    this.cam.setScroll(s.x, s.y);
  }
}

export function fitCamera(scene: Phaser.Scene): ViewCamera {
  return new ViewCamera(scene);
}

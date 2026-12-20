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
 * Points a scene's main camera at a VIEW x VIEW window of the world and keeps it
 * that way when the canvas changes size. Returns the camera.
 */
export function fitCamera(scene: Phaser.Scene): Phaser.Cameras.Scene2D.Camera {
  const cam = scene.cameras.main;
  const fit = (): void => {
    const zoom = scene.scale.width / VIEW;
    cam.setZoom(zoom);
    // With zoom, the camera shows VIEW game pixels around the centre of its viewport.
    cam.setScroll(cam.scrollX, cam.scrollY);
  };
  fit();
  scene.scale.on(Phaser.Scale.Events.RESIZE, fit);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, fit);
  });
  return cam;
}

/**
 * Camera scroll that puts world x at the left edge of the view (and world y at the top).
 * A zoomed camera scales around the centre of its viewport, so scroll is offset by half
 * the difference between the canvas size and the VIEW.
 */
export function scrollFor(scene: Phaser.Scene, worldLeft: number, worldTop = 0): { x: number; y: number } {
  const half = (scene.scale.width - VIEW) / 2;
  return { x: worldLeft - half, y: worldTop - half };
}

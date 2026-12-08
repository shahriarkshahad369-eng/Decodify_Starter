import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { Theme } from '@/types';

/**
 * Cheap parallax backdrop: three layers of shapes at different scroll factors.
 * No textures, no assets. Swap in tile sprites if you want a richer look.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  if (theme.ash) {
    // Doomsday: a burning red sun and ash drifting down over everything.
    sun.fillStyle(0xff3b1a, 0.25);
    sun.fillCircle(GAME.WIDTH - 150, 110, 96);
    scene.add
      .particles(0, 0, TEX.particle, {
        x: { min: 0, max: GAME.WIDTH },
        y: -10,
        lifespan: 6000,
        speedY: { min: 30, max: 70 },
        speedX: { min: -20, max: 20 },
        scale: { min: 0.2, max: 0.6 },
        alpha: { start: 0.7, end: 0 },
        tint: [0x9a8f8a, 0xff8a4a, 0x5a5250],
        frequency: 60,
      })
      .setScrollFactor(0)
      .setDepth(DEPTH.hills - 2);
  }
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(GAME.WIDTH - 150, 110, 52);

  // Dark skies get a field of stars (challenge 7 stretch).
  const r = (theme.sky >> 16) & 0xff;
  const g = (theme.sky >> 8) & 0xff;
  const b = theme.sky & 0xff;
  if (r * 0.3 + g * 0.59 + b * 0.11 < 60) {
    const stars = scene.add
      .graphics()
      .setScrollFactor(0.05)
      .setDepth(DEPTH.hills - 3);
    let s = 17;
    const rand = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const starWidth = widthPx * 0.05 + GAME.WIDTH;
    for (let i = 0; i < 90; i++) {
      stars.fillStyle(0xffffff, 0.25 + rand() * 0.6);
      const size = rand() < 0.15 ? 2 : 1;
      stars.fillRect(rand() * starWidth, rand() * GAME.HEIGHT * 0.7, size, size);
    }
  }

  if (theme.grid !== undefined) {
    // Circuit worlds: a slow-scrolling neon grid behind the hills.
    const gridWidth = widthPx * 0.2 + GAME.WIDTH;
    const grid = scene.add
      .graphics()
      .setScrollFactor(0.2)
      .setDepth(DEPTH.hills - 2);
    grid.lineStyle(1, theme.grid, 0.55);
    for (let x = 0; x < gridWidth + 64; x += 48) grid.lineBetween(x, 0, x, GAME.HEIGHT);
    for (let y = 0; y < GAME.HEIGHT; y += 48) grid.lineBetween(0, y, gridWidth + 64, y);
  }

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}

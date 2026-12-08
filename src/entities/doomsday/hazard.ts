import type { GameScene } from '@/scenes/GameScene';

/** Shared touch checks for the World 3 doomsday enemies (no physics bodies needed). */
export function touches(scene: GameScene, x: number, y: number, radius: number): boolean {
  const p = scene.player;
  if (!p?.active || !p.body) return false;
  return Math.abs(p.x - x) < radius + 11 && Math.abs(p.y - y) < radius + 15;
}

/** True if the player is falling onto something whose top edge is at `top`. */
export function stomping(scene: GameScene, top: number): boolean {
  const p = scene.player;
  return p.body.velocity.y > 40 && p.body.bottom <= top + 14;
}

/** Runs `fn` every frame until `owner` is destroyed. */
export function onFrame(
  scene: GameScene,
  owner: Phaser.GameObjects.GameObject,
  fn: (delta: number) => void,
): void {
  const handler = (_time: number, delta: number): void => {
    if (owner.active) fn(delta);
  };
  scene.events.on('update', handler);
  owner.once('destroy', () => scene.events.off('update', handler));
}

import { GAME } from '@/config/game';
import { Walker } from '@/entities/enemies/Walker';
import type { GameScene } from '@/scenes/GameScene';

/**
 * GLITCH, the cast's rival (challenge 10B). A corrupted walker that flickers
 * and, every couple of seconds, blinks two tiles ahead along its patrol. It
 * only blinks onto open floor, so it can never end up inside a wall or over a
 * pit. Stomp it for 300 points. There is exactly one in the game.
 */
export class Glitch extends Walker {
  private nextBlinkAt = 0;
  private facing = -1;
  private label: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y);
    this.setTint(0xff4fd8);
    this.points = 300;
    this.speed = 80;
    this.label = scene.add
      .text(x, y - 26, 'GLITCH', { fontFamily: GAME.MONO, fontSize: '10px', color: '#ff4fd8' })
      .setOrigin(0.5)
      .setDepth(this.depth);
    this.once('destroy', () => this.label.destroy());
  }

  protected override tick(time: number, delta: number): void {
    super.tick(time, delta);
    if (this.body.velocity.x !== 0) this.facing = Math.sign(this.body.velocity.x);
    this.label.setPosition(this.x, this.y - 26);
    this.setAlpha(Math.random() < 0.08 ? 0.35 : 1);

    if (this.nextBlinkAt === 0) this.nextBlinkAt = time + 2200;
    if (time < this.nextBlinkAt) return;
    this.nextBlinkAt = time + 2200;

    const level = (this.scene as GameScene).level;
    if (!level) return;
    const tile = GAME.TILE_SIZE;
    const targetX = this.x + this.facing * tile * 2;
    const footY = this.body.bottom + 4;
    const clear =
      !level.isSolidAt(targetX, this.y) &&
      !level.isSolidAt(this.x + this.facing * tile, this.y) &&
      level.isSolidAt(targetX, footY) &&
      level.isSolidAt(this.x + this.facing * tile, footY);
    if (!clear) return;
    this.scene.tweens.add({ targets: this, alpha: 0.1, duration: 60, yoyo: true });
    this.body.reset(targetX, this.y);
  }
}

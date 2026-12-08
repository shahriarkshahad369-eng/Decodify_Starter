import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { TEX } from '@/core/textures';
import { sfx } from '@/systems/Sfx';
import type { GameScene } from '@/scenes/GameScene';
import { onFrame, touches } from './hazard';

/**
 * METEOR. Doomsday power: falls from the burning sky. A red shadow on the
 * ground warns you for a moment, then a fireball slams down and bursts.
 * It cannot be stomped: get out from under it.
 */
export class Meteor extends Phaser.GameObjects.Arc {
  private shadow: Phaser.GameObjects.Ellipse;
  private trail: Phaser.GameObjects.Particles.ParticleEmitter;
  private falling = false;
  private readonly groundY: number;

  constructor(
    private gameScene: GameScene,
    x: number,
    groundY: number,
    warnMs = 900,
  ) {
    const top = gameScene.cameras.main.worldView.y - 40;
    super(gameScene, x, top, 14, 0, 360, false, 0xffa040);
    this.groundY = groundY;
    this.setStrokeStyle(4, 0xff3b1a)
      .setDepth(DEPTH.enemies + 1)
      .setVisible(false);
    gameScene.add.existing(this);

    this.shadow = gameScene.add.ellipse(x, groundY, 20, 8, 0xff2a1a, 0.6).setDepth(DEPTH.enemies);
    gameScene.tweens.add({ targets: this.shadow, scaleX: 2.6, scaleY: 1.6, duration: warnMs });
    this.trail = gameScene.add
      .particles(0, 0, TEX.particle, {
        follow: this,
        lifespan: 380,
        speed: { min: 10, max: 50 },
        scale: { start: 1.6, end: 0 },
        tint: [0xff6a2a, 0xffd166, 0x5a1a12],
        frequency: 25,
        emitting: false,
      })
      .setDepth(DEPTH.enemies);

    gameScene.time.delayedCall(warnMs, () => {
      if (!this.active) return;
      this.falling = true;
      this.setVisible(true);
      this.trail.start();
    });

    onFrame(gameScene, this, (delta) => this.tick(delta));
    this.once('destroy', () => {
      this.shadow.destroy();
      this.trail.destroy();
    });
  }

  private tick(delta: number): void {
    if (!this.falling) return;
    this.y += (760 * delta) / 1000;
    if (touches(this.gameScene, this.x, this.y, 14)) this.gameScene.killPlayer();
    if (this.y >= this.groundY - 6) this.explode();
  }

  private explode(): void {
    const scene = this.gameScene;
    const burst = scene.add.particles(this.x, this.groundY - 4, TEX.particle, {
      lifespan: 500,
      speed: { min: 80, max: 260 },
      angle: { min: 200, max: 340 },
      gravityY: 600,
      scale: { start: 2, end: 0 },
      tint: [0xff6a2a, 0xffd166, 0xff3b1a],
      emitting: false,
    });
    burst.setDepth(DEPTH.enemies + 1).explode(24);
    scene.time.delayedCall(700, () => burst.destroy());
    if (touches(scene, this.x, this.groundY - 16, 30)) scene.killPlayer();
    scene.cameras.main.shake(90, 0.006);
    sfx.play('stomp');
    this.destroy();
  }
}

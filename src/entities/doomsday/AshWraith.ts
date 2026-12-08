import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { gameState } from '@/systems/GameState';
import { sfx } from '@/systems/Sfx';
import type { GameScene } from '@/scenes/GameScene';
import { onFrame, stomping, touches } from './hazard';

/**
 * ASH WRAITH. Doomsday power: phases between the living and the dead. It
 * drifts toward you; while it is a faint ghost it cannot hurt you (or be
 * hurt), and when it turns solid red it kills on touch but can be stomped.
 */
export class AshWraith extends Phaser.GameObjects.Ellipse {
  private eyes: Phaser.GameObjects.Text;
  private solid = true;
  private phaseAt = 0;

  constructor(
    private gameScene: GameScene,
    x: number,
    y: number,
    private speed = 55,
  ) {
    super(gameScene, x, y, 30, 36, 0x3a2a2a, 0.95);
    this.setStrokeStyle(2, 0xff6a2a).setDepth(DEPTH.enemies);
    gameScene.add.existing(this);
    this.eyes = gameScene.add
      .text(x, y - 4, '◉ ◉', { fontFamily: 'monospace', fontSize: '10px', color: '#ff3b1a' })
      .setOrigin(0.5)
      .setDepth(DEPTH.enemies + 1);
    this.phaseAt = gameScene.time.now + 1600;
    onFrame(gameScene, this, (delta) => this.tick(delta));
    this.once('destroy', () => this.eyes.destroy());
  }

  private tick(delta: number): void {
    const scene = this.gameScene;
    const p = scene.player;
    if (!p?.active) return;

    if (scene.time.now >= this.phaseAt) {
      this.solid = !this.solid;
      this.phaseAt = scene.time.now + (this.solid ? 1600 : 1200);
      this.setAlpha(this.solid ? 1 : 0.22);
      this.eyes.setAlpha(this.solid ? 1 : 0.3);
    }

    // Drift toward the player, bobbing a little.
    const dx = p.x - this.x;
    const dy = p.y - 10 - this.y;
    const len = Math.hypot(dx, dy) || 1;
    const step = (this.speed * delta) / 1000;
    this.x += (dx / len) * step;
    this.y += (dy / len) * step + Math.sin(scene.time.now / 200) * 0.4;
    this.eyes.setPosition(this.x, this.y - 4);

    if (!this.solid || !touches(scene, this.x, this.y, 14)) return;
    if (stomping(scene, this.y - 18)) {
      p.bounce();
      sfx.play('stomp');
      gameState.addScore(200);
      this.destroy();
    } else {
      scene.killPlayer();
    }
  }
}

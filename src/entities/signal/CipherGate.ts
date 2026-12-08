import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { SIG } from '@/core/signalTextures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A locked gate that dissolves once enough fragments are decoded.
 *
 * Placed like the goal: `y` is the floor-level tile it stands in, and it is
 * three tiles tall. `required` (optional) sets how many fragments open it;
 * by default it needs every fragment in the level.
 */
export class CipherGate extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly required?: number;
  isOpen = false;
  private counter: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, required?: number) {
    super(scene, x, y + GAME.TILE_SIZE / 2, SIG.gate);
    this.required = required;
    this.setOrigin(0.5, 1);
    this.setDepth(DEPTH.platforms);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.gates.add(this);

    this.counter = scene.add
      .text(x, this.y - 112, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#ffd166',
        backgroundColor: '#1a0f2ecc',
        padding: { x: 5, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.platforms);

    scene.tweens.add({
      targets: this,
      alpha: 0.82,
      duration: 500,
      yoyo: true,
      repeat: -1,
    });

    this.once('destroy', () => this.counter.destroy());
  }

  /** How many fragments this gate needs, given the level's total. */
  need(total: number): number {
    return Math.min(total, this.required ?? total);
  }

  showProgress(got: number, total: number): void {
    if (this.isOpen) return;
    this.counter.setText(`${Math.min(got, this.need(total))}/${this.need(total)}`);
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.counter.setText('OPEN').setColor('#3ff0d0');
    this.scene.tweens.add({
      targets: this,
      scaleX: 0,
      alpha: 0,
      duration: 420,
      ease: 'Back.easeIn',
    });
    this.scene.tweens.add({ targets: this.counter, alpha: 0, delay: 900, duration: 400 });
  }
}

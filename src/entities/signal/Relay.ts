import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { SIG } from '@/core/signalTextures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A relay checkpoint. Touch it to bank your progress: you respawn here after
 * a death, with the Bit-Flip state and fragments you had at that moment.
 */
export class Relay extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  lit = false;

  constructor(scene: GameScene, x: number, y: number, alreadyActive: boolean) {
    super(scene, x, y, SIG.relay, alreadyActive ? 1 : 0);
    this.lit = alreadyActive;
    this.setDepth(DEPTH.items);
    this.setScale(1.25);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.body.setSize(20, 32);
    scene.groups.relays.add(this);
  }

  /** Returns true the first time the relay is switched on. */
  activate(): boolean {
    if (this.lit) return false;
    this.lit = true;
    this.setFrame(1);
    this.scene.tweens.add({
      targets: this,
      scaleX: 1.6,
      scaleY: 1.6,
      duration: 120,
      yoyo: true,
    });
    return true;
  }
}

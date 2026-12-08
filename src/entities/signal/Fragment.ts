import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { SIG } from '@/core/signalTextures';
import { gameState } from '@/systems/GameState';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A data fragment. Collect every fragment in a level to decode the Cipher
 * Gate. Fragments banked at a relay stay collected after a death; they are
 * drawn as a faint outline so the player can see what they already have.
 */
export class Fragment extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;

  readonly key: string;
  collected: boolean;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, SIG.fragment);
    this.key = `${Math.round(x)},${Math.round(y)}`;
    this.collected = gameState.isFragmentSecured(this.key);

    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(DEPTH.items);
    scene.groups.fragments.add(this);
    this.body.setAllowGravity(false);
    this.body.setImmovable(true);
    this.body.setSize(18, 18);
    this.body.setOffset(3, 3);

    if (this.collected) {
      this.body.enable = false;
      this.setAlpha(0.22);
      return;
    }

    scene.tweens.add({
      targets: this,
      angle: 360,
      duration: 2600,
      repeat: -1,
    });
    scene.tweens.add({
      targets: this,
      y: y - 5,
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    gameState.collectFragment(this.key);
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      scale: 2.2,
      alpha: 0,
      duration: 260,
      ease: 'Cubic.easeOut',
      onComplete: () => this.setVisible(false),
    });
    return true;
  }
}

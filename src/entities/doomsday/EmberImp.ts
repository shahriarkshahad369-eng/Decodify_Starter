import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { gameState } from '@/systems/GameState';
import { sfx } from '@/systems/Sfx';
import type { GameScene } from '@/scenes/GameScene';
import { onFrame, stomping, touches } from './hazard';

/**
 * EMBER IMP. Doomsday power: spits arcing embers at you. It paces back and
 * forth on the ground and lobs a fireball whenever you are in range. Stomp
 * it to put it out; touching it or an ember costs a life.
 */
export class EmberImp extends Phaser.GameObjects.Rectangle {
  private dir = -1;
  private readonly homeX: number;
  private nextShot = 0;

  constructor(
    private gameScene: GameScene,
    x: number,
    y: number,
    private fireEvery = 1900,
  ) {
    super(gameScene, x, y + 4, 24, 24, 0xff5a1a);
    this.homeX = x;
    this.setStrokeStyle(2, 0xffd166).setDepth(DEPTH.enemies);
    gameScene.add.existing(this);
    gameScene.tweens.add({ targets: this, scaleY: 0.85, duration: 180, yoyo: true, repeat: -1 });
    this.nextShot = gameScene.time.now + 1000;
    onFrame(gameScene, this, (delta) => this.tick(delta));
  }

  private tick(delta: number): void {
    const scene = this.gameScene;
    const p = scene.player;
    if (!p?.active) return;

    this.x += (this.dir * 40 * delta) / 1000;
    if (Math.abs(this.x - this.homeX) > 48) this.dir *= -1;

    const dist = p.x - this.x;
    if (scene.time.now >= this.nextShot && Math.abs(dist) < 420) {
      this.nextShot = scene.time.now + this.fireEvery;
      this.shoot(Math.sign(dist) || 1);
    }

    if (!touches(scene, this.x, this.y, 12)) return;
    if (stomping(scene, this.y - 12)) {
      p.bounce();
      sfx.play('stomp');
      gameState.addScore(150);
      this.destroy();
    } else {
      scene.killPlayer();
    }
  }

  private shoot(dir: number): void {
    const scene = this.gameScene;
    const ember = scene.add.circle(this.x, this.y - 14, 6, 0xffd166).setDepth(DEPTH.enemies + 1);
    ember.setStrokeStyle(2, 0xff3b1a);
    const vx = dir * 210;
    let vy = -420;
    const born = scene.time.now;
    onFrame(scene, ember, (delta) => {
      const s = delta / 1000;
      vy += 900 * s;
      ember.x += vx * s;
      ember.y += vy * s;
      if (touches(scene, ember.x, ember.y, 6)) scene.killPlayer();
      if (scene.time.now - born > 2500 || ember.y > scene.level.heightPx) ember.destroy();
    });
  }
}

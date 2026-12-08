import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { GameScene } from '@/scenes/GameScene';

/**
 * THE DOOM WALL (World 3). A wall of red static that sweeps in from the left
 * and never stops. It cannot be stomped: touch it and you lose a life. Every
 * loop of the endless run makes it faster (see `LoopGate`).
 */
export class DoomWall extends Phaser.GameObjects.Rectangle {
  /** Base speed in px/s; each loop adds to it. */
  static baseSpeed = 70;
  static perLoop = 22;
  /** How many times the player has looped this run. Shared with LoopGate. */
  static loops = 0;

  private glow: Phaser.GameObjects.Rectangle;
  private readonly startX: number;
  /** Scene time before which the wall waits (a short grace period). */
  private readonly holdUntil: number;
  private readonly onUpdate: (time: number, delta: number) => void;

  constructor(
    private gameScene: GameScene,
    x: number,
  ) {
    const height = 2000;
    super(gameScene, x, 0, 64, height, 0xff2a1a, 0.55);
    // Start well off-screen to the left, so the player gets a head start.
    this.startX = x - 420;
    this.x = this.startX;
    this.setOrigin(1, 0).setDepth(DEPTH.overlay - 10);
    gameScene.add.existing(this);
    this.glow = gameScene.add
      .rectangle(this.startX, 0, 18, height, 0xffb38a, 0.85)
      .setOrigin(0, 0)
      .setDepth(DEPTH.overlay - 10);
    gameScene.tweens.add({ targets: this, alpha: 0.35, duration: 260, yoyo: true, repeat: -1 });

    this.holdUntil = gameScene.time.now + 1500;
    this.onUpdate = (_time, delta) => this.tick(delta);
    gameScene.events.on('update', this.onUpdate);
    this.once('destroy', () => {
      gameScene.events.off('update', this.onUpdate);
      this.glow.destroy();
    });
  }

  get speed(): number {
    return DoomWall.baseSpeed + DoomWall.loops * DoomWall.perLoop;
  }

  /** Send the wall back behind the player (after a loop). */
  rewind(): void {
    this.x = this.startX;
  }

  private tick(delta: number): void {
    const scene = this.gameScene;
    const player = scene.player;
    if (!player || !player.active || scene.time.now < this.holdUntil) return;
    // Never fall hopelessly far behind: it catches up to one screen away.
    const minX = player.x - GAME.WIDTH * 0.75;
    this.x = Math.max(this.x + (this.speed * delta) / 1000, minX);
    this.glow.x = this.x;
    if (player.x - 10 < this.x) scene.killPlayer();
  }
}

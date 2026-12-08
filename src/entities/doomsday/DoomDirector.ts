import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { bus } from '@/core/EventBus';
import type { GameScene } from '@/scenes/GameScene';
import { AshWraith } from './AshWraith';
import { DoomWall } from './DoomWall';
import { EmberImp } from './EmberImp';
import { Meteor } from './Meteor';

/**
 * THE DOOM DIRECTOR. An invisible entity that makes World 3 harder over time.
 * THREAT LEVEL = loops completed + one per 20 seconds survived.
 *   threat 1+  meteors rain ahead of you
 *   threat 2+  ash wraiths rise behind you
 *   threat 3+  ember imps drop onto the path ahead
 * Each threat level also shortens the gap between spawns.
 */
export class DoomDirector extends Phaser.GameObjects.Zone {
  private threat = -1;
  private readonly startedAt: number;
  private nextSpawn: number;
  private readonly onUpdate: () => void;

  constructor(private gameScene: GameScene) {
    super(gameScene, 0, 0, 1, 1);
    gameScene.add.existing(this);
    this.startedAt = gameScene.time.now;
    this.nextSpawn = this.startedAt + 3000;
    this.onUpdate = () => this.tick();
    gameScene.events.on('update', this.onUpdate);
    this.once('destroy', () => gameScene.events.off('update', this.onUpdate));
  }

  get threatLevel(): number {
    const survived = Math.floor((this.gameScene.time.now - this.startedAt) / 20000);
    return Math.min(9, DoomWall.loops + survived);
  }

  private tick(): void {
    const scene = this.gameScene;
    const p = scene.player;
    if (!p?.active) return;

    const threat = this.threatLevel;
    if (threat !== this.threat) {
      if (this.threat >= 0 && threat > this.threat) {
        bus.emit('toast', { text: `☢ THREAT LEVEL ${threat} ☢  ${this.describe(threat)}` });
        scene.cameras.main.flash(200, 120, 0, 0);
      }
      this.threat = threat;
    }
    if (threat < 1 || scene.time.now < this.nextSpawn) return;
    this.nextSpawn = scene.time.now + Math.max(900, 3600 - threat * 380);

    const groundY = 15 * GAME.TILE_SIZE;
    const ahead = p.x + Phaser.Math.Between(140, 420);
    const roll = Math.random();
    if (threat >= 3 && roll < 0.25) {
      new EmberImp(
        scene,
        ahead + 120,
        14 * GAME.TILE_SIZE + 16,
        Math.max(1100, 2200 - threat * 120),
      );
    } else if (threat >= 2 && roll < 0.55) {
      new AshWraith(scene, p.x - 260, p.y - 120, 45 + threat * 8);
    } else {
      new Meteor(scene, ahead, groundY, Math.max(550, 1000 - threat * 50));
      if (threat >= 4) new Meteor(scene, ahead + 90, groundY, 800);
    }
  }

  private describe(threat: number): string {
    if (threat === 1) return 'meteors are falling';
    if (threat === 2) return 'ash wraiths are rising';
    if (threat === 3) return 'ember imps have arrived';
    return 'everything is faster';
  }
}

import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { SIG } from '@/core/signalTextures';
import { bus } from '@/core/EventBus';
import { gameState } from '@/systems/GameState';
import { sfx } from '@/systems/Sfx';
import { DoomWall } from '@/entities/doomsday/DoomWall';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The LOOP GATE at the end of World 3. Reaching it throws the player back to
 * the start of the level, one loop deeper: +500 points, the Doom Wall speeds
 * up, and the run continues. The level never ends, only your lives do.
 */
export class LoopGate extends Phaser.GameObjects.Image {
  private readonly onUpdate: () => void;
  private cooldownUntil = 0;

  constructor(
    private gameScene: GameScene,
    x: number,
    y: number,
  ) {
    super(gameScene, x, y + GAME.TILE_SIZE / 2, SIG.gate);
    this.setOrigin(0.5, 1).setTint(0xff6a2a).setDepth(DEPTH.platforms);
    gameScene.add.existing(this);
    gameScene.tweens.add({ targets: this, alpha: 0.6, duration: 300, yoyo: true, repeat: -1 });
    gameScene.add
      .text(x, this.y - 104, 'LOOP', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#ffb38a',
        backgroundColor: '#2a0a0acc',
        padding: { x: 5, y: 3 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.platforms);

    this.onUpdate = () => this.check();
    gameScene.events.on('update', this.onUpdate);
    this.once('destroy', () => gameScene.events.off('update', this.onUpdate));
  }

  private check(): void {
    const scene = this.gameScene;
    const player = scene.player;
    if (!player?.active || scene.time.now < this.cooldownUntil) return;
    if (Math.abs(player.x - this.x) > 28 || player.y < this.y - 110 || player.y > this.y + 32)
      return;
    this.cooldownUntil = scene.time.now + 1000;

    DoomWall.loops += 1;
    gameState.addScore(500);
    const start = scene.level.tileToWorld(
      scene.levelDef.playerStart.x,
      scene.levelDef.playerStart.y,
    );
    player.body.reset(start.x, start.y);
    for (const child of scene.children.list) {
      if (child instanceof DoomWall) child.rewind();
    }
    sfx.play('gate');
    scene.cameras.main.flash(300, 255, 80, 30);
    bus.emit('toast', {
      text: `LOOP ${DoomWall.loops + 1}  ·  +500  ·  the wall is faster and the threat rises`,
    });
  }
}

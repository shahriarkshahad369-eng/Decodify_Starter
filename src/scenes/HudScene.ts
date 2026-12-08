import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';
import { isTouchDevice } from '@/ui/touch';
import { BIT_COLORS, BIT_CSS, SIG } from '@/core/signalTextures';
import { oracleOnline } from '@/ai/oracle';
import { sfx } from '@/systems/Sfx';
import { formatTime } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { BitValue } from '@/types';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private fragmentText?: Phaser.GameObjects.Text;
  private bitBox?: Phaser.GameObjects.Rectangle;
  private bitText?: Phaser.GameObjects.Text;
  private oracleText!: Phaser.GameObjects.Text;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, 0x0b1220, 0.5)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);

    this.add.image(30, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(48, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffe9a8' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(136, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: '#dbe7ff' })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH / 2, 16, level?.name ?? '', {
        fontFamily: GAME.FONT,
        fontSize: '17px',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#00000088', 3);

    this.livesText = this.add
      .text(GAME.WIDTH - 62, 27, '', { fontFamily: GAME.FONT, fontSize: '20px', color: '#ff8ba5' })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 24, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // Hints and toasts sit in a compact caption just under the HUD bar, over
    // the sky, so they never cover the ground, coins or characters.
    this.toast = this.add
      .text(GAME.WIDTH / 2, 62, '', {
        fontFamily: GAME.FONT,
        fontSize: '15px',
        color: '#ffffff',
        backgroundColor: '#0b1220f0',
        padding: { x: 12, y: 7 },
        align: 'center',
        lineSpacing: 3,
        wordWrap: { width: 500 },
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    // Run timer and death counter, under the level name.
    this.statusText = this.add
      .text(GAME.WIDTH / 2, 38, '', { fontFamily: GAME.MONO, fontSize: '12px', color: '#9fb4cc' })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud);

    const game = this.scene.get(SCENES.GAME) as GameScene;

    if (game.fragmentsTotal > 0) {
      this.add.image(262, 27, SIG.fragment).setDepth(DEPTH.hud).setScale(0.9);
      this.fragmentText = this.add
        .text(278, 27, '', { fontFamily: GAME.FONT, fontSize: '18px', color: '#ffd166' })
        .setOrigin(0, 0.5)
        .setDepth(DEPTH.hud);
      this.setFragments(game.fragmentsGot, game.fragmentsTotal);
    }

    if (game.level?.hasBits) {
      this.bitBox = this.add
        .rectangle(GAME.WIDTH - 196, 27, 74, 28, 0x0b1220, 0.9)
        .setDepth(DEPTH.hud);
      this.bitText = this.add
        .text(GAME.WIDTH - 196, 27, '', {
          fontFamily: GAME.MONO,
          fontSize: '15px',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.hud);
      this.setBit(game.level.bit, false);
    }

    this.oracleText = this.add
      .text(GAME.WIDTH - 12, GAME.HEIGHT - 8, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#b48cff',
      })
      .setOrigin(1, 1)
      .setShadow(0, 1, '#000000', 2)
      .setDepth(DEPTH.hud);
    this.setOracle(oracleOnline());

    this.add
      .text(12, GAME.HEIGHT - 8, isTouchDevice() ? '' : 'H  ask ORACLE   ·   M  mute', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: '#9fb4cc',
      })
      .setOrigin(0, 1)
      .setShadow(0, 1, '#000000', 2)
      .setDepth(DEPTH.hud);

    this.refreshStats();

    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('toast', ({ text }) => this.showToast(text)),
      bus.on('fragments:changed', ({ got, total }) => this.setFragments(got, total)),
      bus.on('bit:changed', ({ bit }) => this.setBit(bit, true)),
      bus.on('oracle:status', ({ online }) => this.setOracle(online)),
    );

    if (level?.hint) {
      this.time.delayedCall(400, () => this.showToast(level.hint ?? ''));
    }

    if (isTouchDevice()) {
      this.touch = new TouchControls(this, {
        pause: () => this.pauseGame(),
        hint: () => (this.scene.get(SCENES.GAME) as GameScene).askOracle(),
        mute: () => {
          const muted = sfx.toggleMute();
          bus.emit('toast', { text: muted ? 'Sound off' : 'Sound on' });
        },
      });
    }

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  override update(): void {
    const mute = sfx.muted ? '   ♪ muted (M)' : '';
    this.statusText.setText(
      `⏱ ${formatTime(gameState.levelTimeMs)}   ✖ ${gameState.levelDeaths}${mute}`,
    );
  }

  private setFragments(got: number, total: number): void {
    if (!this.fragmentText) return;
    this.fragmentText.setText(`${got}/${total}`);
    this.fragmentText.setColor(got >= total ? '#3ff0d0' : '#ffd166');
    this.tweens.add({ targets: this.fragmentText, scale: 1.3, duration: 90, yoyo: true });
  }

  private setBit(bit: BitValue, animate: boolean): void {
    if (!this.bitBox || !this.bitText) return;
    this.bitBox.setStrokeStyle(2, BIT_COLORS[bit], 1);
    this.bitText.setText(`BIT ${bit}`).setColor(BIT_CSS[bit]);
    if (animate) {
      this.tweens.add({
        targets: [this.bitBox, this.bitText],
        scale: 1.18,
        duration: 70,
        yoyo: true,
      });
    }
  }

  private setOracle(online: boolean | null): void {
    if (online === null) {
      this.oracleText.setText('');
      return;
    }
    this.oracleText.setText(online ? 'ORACLE ● live AI' : 'ORACLE ○ offline · authored lines');
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showToast(text: string): void {
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);

    this.tweens.add({
      targets: this.toast,
      alpha: 1,
      duration: 180,
      onComplete: () => {
        this.time.delayedCall(4200, () => {
          this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
        });
      },
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}

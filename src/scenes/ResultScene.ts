import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { bus } from '@/core/EventBus';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import { isTouchDevice } from '@/ui/touch';
import { addMenuNav, type MenuItem } from '@/ui/MenuNav';
import type { RunResult } from '@/types';
import { formatTime } from '@/utils/math';
import { sfx } from '@/systems/Sfx';

/** End-of-level / game-over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, complete ? 0x10251c : 0x26141a, 0.92)
      .setOrigin(0)
      .setDepth(DEPTH.background);

    this.add
      .text(GAME.WIDTH / 2, 100, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: complete ? '#b7f0c8' : '#ffb4b4',
        stroke: '#0b1220',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 152, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: '#eaf3ff',
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const lines = complete
      ? [
          `Coins collected   ${data.coins}`,
          `Score             ${data.score}`,
          `Lives remaining   ${data.lives}`,
          `Time              ${formatTime(data.timeMs ?? 0)}`,
          `Deaths            ${data.deaths ?? 0}`,
        ]
      : [`Coins collected   ${data.coins}`, `Score             ${data.score}`];

    this.add
      .text(GAME.WIDTH / 2, 188, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: '#dbe7ff',
        align: 'left',
        lineSpacing: 5,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && best) {
      this.add
        .text(
          GAME.WIDTH / 2,
          330,
          `best on this level   ${best.coins} coins  ·  ${best.score} pts` +
            (best.timeMs ? `  ·  ${formatTime(best.timeMs)}` : ''),
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: '#9fb4cc',
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    const menu: MenuItem[] = [];
    const add = (y: number, label: string, primary: boolean, action: () => void): void => {
      const button = new Button(this, GAME.WIDTH / 2, y, label, {
        primary,
        width: 300,
        height: 50,
        onClick: action,
      });
      menu.push({ button, action });
    };
    if (complete && next) {
      add(392, `Next: ${next.name}`, true, () => this.startNext(next.id));
      add(452, 'Retry this level', false, () => this.retry());
    } else if (complete) {
      add(392, 'Back to level select', true, () => this.toSelect());
      add(452, 'Retry this level', false, () => this.retry());
    } else {
      add(392, 'Try again', true, () => this.retry());
      add(452, 'Level select', false, () => this.toSelect());
    }
    addMenuNav(this, menu);

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 26,
        isTouchDevice()
          ? 'Tap an option'
          : '↑ ↓  choose      ENTER  select      R  retry      ESC  level select',
        { fontFamily: GAME.MONO, fontSize: '12px', color: '#c9d6e8' },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    if (!complete) sfx.play('denied');
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    gameState.startLevel(levelId);
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    // Full hearts and a fresh attempt; keep the score earned on earlier levels.
    if (gameState.currentLevelId === this.result.levelId) gameState.restartLevel(true);
    else gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}

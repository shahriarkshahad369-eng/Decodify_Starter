import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { WORLDS, type World } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import type { LevelDef } from '@/types';
import { formatTime } from '@/utils/math';
import { sfx } from '@/systems/Sfx';

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  locked: boolean;
  /** Which world row the card is in, and its position in that row. */
  row: number;
  col: number;
}

/**
 * Level select. Shows every level in the world, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    // Scene instances are reused, so clear state left from the last visit
    // (otherwise a restart after U keeps stale, destroyed cards around).
    this.cards = [];
    this.selected = 0;

    const theme = resolveTheme('circuit');
    createBackground(this, theme, GAME.WIDTH);

    this.add
      .text(GAME.WIDTH / 2, 52, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '38px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b2430',
        strokeThickness: 8,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME.WIDTH / 2, 90, 'Beat a level to unlock the next one', {
        fontFamily: GAME.FONT,
        fontSize: '16px',
        color: '#e6f0ff',
      })
      .setOrigin(0.5);

    let worldIndex = 0;
    for (const world of WORLDS) {
      this.add
        .text(GAME.WIDTH / 2, 132 + worldIndex * 190, `WORLD ${world.id}  ·  ${world.name}`, {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          color: world.id === 2 ? '#3ff0d0' : '#ffe9a8',
        })
        .setOrigin(0.5);

      world.levels.forEach((level, localIndex) => {
        this.createCard(world, level, worldIndex, localIndex, 132 + worldIndex * 190 + 84);
      });
      worldIndex += 1;
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 34,
        '← → ↑ ↓  select      ENTER  play      1-9  quick play      U  unlock all      ESC  back',
        { fontFamily: GAME.MONO, fontSize: '13px', color: '#dbe7ff' },
      )
      .setOrigin(0.5);

    this.select(0);

    // Keys are read from the window directly. The game's InputManager calls
    // preventDefault on arrows and Space (so the page never scrolls), and
    // Phaser's own keyboard ignores events that were already prevented, so
    // `keydown-LEFT` style listeners would never fire here.
    const onKey = (event: KeyboardEvent): void => this.handleKey(event);
    window.addEventListener('keydown', onKey);
    this.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
  }

  private handleKey(event: KeyboardEvent): void {
    if (!this.scene.isActive()) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
    if (digit) {
      const index = Number(digit[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
      return;
    }
    switch (event.code) {
      case 'ArrowLeft':
      case 'KeyA':
        this.move(-1);
        break;
      case 'ArrowRight':
      case 'KeyD':
        this.move(1);
        break;
      case 'ArrowUp':
      case 'KeyW':
        this.moveRow(-1);
        break;
      case 'ArrowDown':
      case 'KeyS':
        this.moveRow(1);
        break;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space':
        if (!event.repeat) this.startSelected();
        break;
      case 'KeyU':
        if (event.repeat) break;
        save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
        sfx.play('gate');
        this.scene.restart();
        break;
      case 'Escape':
        this.scene.start(SCENES.TITLE);
        break;
      default:
        break;
    }
  }

  private createCard(
    world: World,
    level: LevelDef,
    row: number,
    localIndex: number,
    y: number,
  ): void {
    const unlocked = save.isUnlocked(level.id);
    const width = 220;
    const height = 128;
    const gap = 26;
    const total = world.levels.length * width + (world.levels.length - 1) * gap;
    const x = GAME.WIDTH / 2 - total / 2 + width / 2 + localIndex * (width + gap);

    const frame = this.add.rectangle(0, 0, width, height, 0x16202e, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(2, 0xffffff, 0.2);

    const number = this.add
      .text(0, -height / 2 + 8, level.id, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: '#9fb4cc',
      })
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -16, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: unlocked ? '#ffffff' : '#7d8ea6',
        align: 'center',
        wordWrap: { width: width - 30 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(
        0,
        20,
        best
          ? `${best.coins} coins  ·  ${best.score} pts` +
              (best.timeMs
                ? `
best time  ${formatTime(best.timeMs)}`
                : '')
          : 'not played yet',
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: best ? '#ffe9a8' : '#b9c9dd',
          align: 'center',
          lineSpacing: 3,
          wordWrap: { width: width - 24 },
        },
      )
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 16, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: unlocked ? '#7ef2d0' : '#c98a8a',
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, number, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked, row, col: localIndex });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    this.cards.forEach((card, i) => {
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 3 : 2, active ? 0xffd166 : 0xffffff, active ? 0.95 : 0.2);
      card.frame.setFillStyle(active ? 0x1f2d40 : 0x16202e, 0.94);
    });
  }

  private move(delta: number): void {
    sfx.play('select');
    this.select(this.selected + delta);
  }

  /** Jump to the world row above or below, keeping roughly the same column. */
  private moveRow(delta: number): void {
    const current = this.cards[this.selected];
    if (!current) return;
    const rows = Math.max(...this.cards.map((c) => c.row)) + 1;
    const target = (current.row + delta + rows) % rows;
    const inRow = this.cards.filter((c) => c.row === target);
    if (inRow.length === 0) return;
    const pick = inRow[Math.min(current.col, inRow.length - 1)];
    sfx.play('select');
    this.select(this.cards.indexOf(pick));
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;

    if (card.locked) {
      sfx.play('denied');
      this.cameras.main.shake(120, 0.004);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}

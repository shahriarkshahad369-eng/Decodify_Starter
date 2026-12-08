import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import { sfx } from '@/systems/Sfx';
import { oracleHint } from '@/ai/oracle';
import { BIT_COLORS } from '@/core/signalTextures';
import type { CipherGate } from '@/entities/signal/CipherGate';
import type { Fragment } from '@/entities/signal/Fragment';
import type { Relay } from '@/entities/signal/Relay';
import type { BitValue, LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  /** Signal Lost: data fragments, cipher gates, relay checkpoints. */
  fragments: Phaser.Physics.Arcade.Group;
  gates: Phaser.Physics.Arcade.StaticGroup;
  relays: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();
  private unsubscribers: Array<() => void> = [];
  /** Fragments in this level, and how many are decoded so far. */
  fragmentsTotal = 0;
  fragmentsGot = 0;
  private nextOracleAt = 0;

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.platformPrev.clear();
    gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      fragments: this.physics.add.group({ allowGravity: false }),
      gates: this.physics.add.staticGroup(),
      relays: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    // Respawn at the last relay if one was reached on this level.
    const checkpoint = gameState.checkpoint?.levelId === def.id ? gameState.checkpoint : null;
    const spawn = checkpoint ?? this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);
    this.level.setBit(checkpoint?.bit ?? 0, this.player.body);
    this.initFragments();

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    this.unsubscribers.push(
      bus.on('player:jumped', () => {
        this.flipBits();
        this.advanceNpcs();
      }),
    );
    this.maybeOracleHint();

    this.events.once('shutdown', () => {
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.levelTimeMs += delta;
    this.player.update(time, delta);
    this.carryRiders();
    this.level.updatePending(this.player.body);

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, this.level.bits[0]);
    this.physics.add.collider(this.player, this.level.bits[1]);
    this.physics.add.collider(this.player, this.groups.gates);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);
    this.physics.add.collider(this.groups.enemies, this.level.bits[0]);
    this.physics.add.collider(this.groups.enemies, this.level.bits[1]);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);

    this.physics.add.overlap(this.player, this.groups.fragments, (_p, object) => {
      this.handleFragment(object as Fragment);
    });

    this.physics.add.overlap(this.player, this.groups.relays, (_p, object) => {
      this.handleRelay(object as Relay);
    });

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (this.finished) return;
      // Restart from the last relay with full hearts.
      gameState.restartLevel(false);
      this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-H', () => this.askOracle());
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    if (coin.bonusScore > 0) {
      gameState.addScore(coin.bonusScore);
      bus.emit('toast', { text: `Data chip  +${10 + coin.bonusScore}` });
    }
    sfx.play(coin.bonusScore > 0 ? 'fragment' : 'coin');
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  /* ------------------------------------------------------ signal lost */

  /** Every jump swaps which Bit-Flip set is solid. */
  private flipBits(): void {
    if (!this.level.hasBits || this.finished || this.dying) return;
    const next: BitValue = this.level.bit === 0 ? 1 : 0;
    this.level.setBit(next, this.player.body);
    sfx.play('flip');
    bus.emit('bit:changed', { bit: next });
    this.cameras.main.flash(60, ...hexToRgb(BIT_COLORS[next]), false);
  }

  private initFragments(): void {
    const fragments = this.groups.fragments.getChildren() as Fragment[];
    this.fragmentsTotal = fragments.length;
    this.fragmentsGot = fragments.filter((f) => f.collected).length;
    this.updateGates(false);
  }

  private handleFragment(fragment: Fragment): void {
    if (!fragment.collect()) return;
    this.fragmentsGot += 1;
    gameState.addScore(50);
    sfx.play('fragment');
    this.burst(fragment.x, fragment.y, 0xffd166, 10);
    bus.emit('toast', { text: `Fragment decoded  ${this.fragmentsGot}/${this.fragmentsTotal}` });
    this.updateGates(true);
  }

  /** Refresh gate counters; open any gate whose requirement is met. */
  private updateGates(announce: boolean): void {
    bus.emit('fragments:changed', { got: this.fragmentsGot, total: this.fragmentsTotal });
    for (const child of this.groups.gates.getChildren()) {
      const gate = child as CipherGate;
      gate.showProgress(this.fragmentsGot, this.fragmentsTotal);
      if (gate.isOpen || this.fragmentsGot < gate.need(this.fragmentsTotal)) continue;
      gate.open();
      if (!announce) continue;
      sfx.play('gate');
      this.cameras.main.shake(220, 0.006);
      this.burst(gate.x, gate.y - 48, 0xff4fd8, 20);
      bus.emit('toast', { text: 'CIPHER DECODED. The gate is open.' });
      bus.emit('gate:opened', { levelId: this.levelDef.id });
      this.cheerCast();
    }
  }

  /** Jumping beside an NPC moves its dialogue to the next line. */
  private advanceNpcs(): void {
    const now = this.time.now;
    for (const child of this.groups.npcs.getChildren()) (child as Npc).advance(now);
  }

  /** The cast reacts to progress: NPCs get new lines once the gate opens. */
  private cheerCast(): void {
    for (const child of this.groups.npcs.getChildren()) {
      const npc = child as Npc;
      if (npc.npcName === 'Patch')
        npc.setLines(['You cracked the cipher!', 'I owe Byte a coin now.']);
      if (npc.npcName === 'Byte') npc.setLines(['Gate down. Told you you could.', 'Go, go, go!']);
    }
  }

  private handleRelay(relay: Relay): void {
    if (!relay.activate()) return;
    gameState.reachCheckpoint({
      levelId: this.levelDef.id,
      x: relay.x,
      y: relay.y,
      bit: this.level.bit,
    });
    const healed = gameState.gainLife();
    sfx.play('relay');
    this.burst(relay.x, relay.y - 12, 0x3ff0d0, 12);
    bus.emit('toast', {
      text: healed ? 'Relay online. +1 life restored.' : 'Relay online. Progress saved.',
    });
    bus.emit('checkpoint:reached', { x: relay.x, y: relay.y });
  }

  /** H: ask the ORACLE for a tip at any time (AI when online, authored offline). */
  askOracle(): void {
    if (this.finished || this.dying) return;
    if (this.time.now < this.nextOracleAt) return;
    this.nextOracleAt = this.time.now + 2500;
    const def = this.levelDef;
    bus.emit('toast', { text: 'ORACLE is decoding...' });
    void oracleHint(def, gameState.levelDeaths).then((tip) => {
      if (!this.scene.isActive() || this.levelDef !== def) return;
      sfx.play('oracle');
      bus.emit('toast', { text: `ORACLE: ${tip}` });
    });
  }

  /**
   * After the third death on a level, and every second death after that, the
   * ORACLE offers a tip: AI-written when a gateway answers, authored otherwise.
   */
  private maybeOracleHint(): void {
    const deaths = gameState.levelDeaths;
    if (deaths < 3 || deaths % 2 === 0) return;
    const def = this.levelDef;
    void oracleHint(def, deaths).then((tip) => {
      if (!this.scene.isActive() || this.levelDef !== def) return;
      this.time.delayedCall(900, () => {
        sfx.play('oracle');
        bus.emit('toast', { text: `ORACLE: ${tip}` });
      });
    });
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      sfx.play('stomp');
      gameState.addScore(enemy.points);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    sfx.play('hurt');
    this.cameras.main.shake(90, 0.005);
    this.burst(player.x, player.y, 0xff6b6b, 5);
    if (!gameState.loseLife()) this.gameOver();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    sfx.play('spring');
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    sfx.play('die');
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
      timeMs: gameState.levelTimeMs,
    });
    sfx.play('win');

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
      timeMs: gameState.levelTimeMs,
      deaths: gameState.levelDeaths,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}

function hexToRgb(hex: number): [number, number, number] {
  return [(hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff];
}

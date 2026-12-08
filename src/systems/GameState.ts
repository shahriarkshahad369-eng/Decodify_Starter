import { bus } from '@/core/EventBus';
import type { BitValue } from '@/types';

/** A relay the player has switched on, with the world state to restore. */
export interface Checkpoint {
  levelId: string;
  /** Pixel position to respawn at. */
  x: number;
  y: number;
  /** Bit-Flip state when the relay was reached. */
  bit: BitValue;
}

/**
 * Run state that must survive a scene restart: lives, coins, score, plus the
 * Signal Lost additions (checkpoint, secured fragments, deaths, level timer).
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';

  /** Last relay reached on the current level, if any. */
  checkpoint: Checkpoint | null = null;
  /** Fragment keys banked at a relay; they stay collected after a death. */
  securedFragments = new Set<string>();
  /** Fragment keys picked up since the last relay; lost on death. */
  pendingFragments = new Set<string>();
  /** Deaths on the current level. Drives the ORACLE's adaptive hints. */
  levelDeaths = 0;
  /** Time spent on the current level, accumulated across deaths, ms. */
  levelTimeMs = 0;
  /** Score and coins the run had when this level was entered (restart rolls back to these). */
  private levelEntryScore = 0;
  private levelEntryCoins = 0;

  startRun(levelId: string): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.currentLevelId = '';
    this.startLevel(levelId);
  }

  /**
   * Entering a level keeps lives/score and resets per-attempt counters.
   * Re-entering the same level (death, restart) keeps the checkpoint, the
   * banked fragments, the death count, and the timer.
   */
  startLevel(levelId: string): void {
    if (levelId !== this.currentLevelId) {
      this.checkpoint = null;
      this.securedFragments.clear();
      this.levelDeaths = 0;
      this.levelTimeMs = 0;
      this.levelEntryScore = this.score;
      this.levelEntryCoins = this.coins;
    }
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.pendingFragments.clear();
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    this.levelDeaths += 1;
    bus.emit('lives:changed', { lives: this.lives });
    bus.emit('deaths:changed', { deaths: this.levelDeaths });
    return this.lives > 0;
  }

  /** Grant a life (relays restore one, capped at 3). Returns true if granted. */
  gainLife(max = 3): boolean {
    if (this.lives >= max) return false;
    this.lives += 1;
    bus.emit('lives:changed', { lives: this.lives });
    return true;
  }

  collectFragment(key: string): void {
    this.pendingFragments.add(key);
  }

  isFragmentSecured(key: string): boolean {
    return this.securedFragments.has(key);
  }

  /** Bank the relay and every fragment picked up since the last one. */
  reachCheckpoint(checkpoint: Checkpoint): void {
    this.checkpoint = checkpoint;
    for (const key of this.pendingFragments) this.securedFragments.add(key);
    this.pendingFragments.clear();
  }

  /** Forget the relay and fragments so a level starts truly fresh. */
  clearCheckpoint(): void {
    this.checkpoint = null;
    this.securedFragments.clear();
    this.pendingFragments.clear();
  }

  /**
   * A player-chosen restart (not a death): hearts refill to full, and score
   * and coins roll back to what they were when the level was entered, so
   * re-collecting the same coins never inflates the score.
   *
   * `fromStart` also forgets the relay, banked fragments, deaths and timer.
   * Without it (in-game R) the player restarts at the last relay.
   */
  restartLevel(fromStart: boolean): void {
    this.lives = 3;
    this.score = this.levelEntryScore;
    this.coins = this.levelEntryCoins;
    this.levelCoins = 0;
    this.pendingFragments.clear();
    if (fromStart) {
      this.clearCheckpoint();
      this.levelDeaths = 0;
      this.levelTimeMs = 0;
    }
    bus.emit('lives:changed', { lives: this.lives });
    bus.emit('score:changed', { score: this.score });
    bus.emit('coins:changed', { coins: this.coins });
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.clearCheckpoint();
    this.levelDeaths = 0;
    this.levelTimeMs = 0;
    this.levelEntryScore = 0;
    this.levelEntryCoins = 0;
  }
}

export const gameState = new GameState();

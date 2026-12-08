/**
 * Shared, framework-free types.
 *
 * Everything here is data only. Nothing in this file imports Phaser, which is
 * why the level validator and the unit tests can use it in plain Node.
 */

/** The kinds of tile the level loader understands. */
export type TileKind = 'solid' | 'oneway' | 'spike' | 'spring' | 'bit0' | 'bit1';

/** Which Bit-Flip tile set is currently solid. Every jump flips it. */
export type BitValue = 0 | 1;

/** A point in **tile** units (fractional values are allowed). */
export interface TilePoint {
  x: number;
  y: number;
}

/**
 * One thing to place in a level. `type` is looked up in the entity registry,
 * so participants add new object types without touching the loader.
 */
export interface SpawnSpec {
  type: string;
  x: number;
  y: number;
  [key: string]: unknown;
}

/**
 * A level is plain JSON: a rectangular ASCII map plus a list of objects.
 * See docs/LEVEL_FORMAT.md for a guided tour.
 */
export interface LevelDef {
  id: string;
  world: number;
  name: string;
  /** Visual theme. Defaults to `meadow`. */
  theme?: ThemeName;
  /** Optional override; defaults to GAME.TILE_SIZE (32). */
  tileSize?: number;
  /** Where the player appears, in tile units. */
  playerStart: TilePoint;
  /** Maps single characters in `map` to a tile kind. Unlisted chars are empty. */
  legend: Record<string, TileKind>;
  /** Equal-length rows of characters. */
  map: string[];
  /** Enemies, coins, NPCs, the goal, platforms… */
  objects?: SpawnSpec[];
  /** Short line shown when the level starts. */
  hint?: string;
  /**
   * Authored tips the ORACLE falls back to when a player keeps dying and the
   * AI gateway is offline. Optional.
   */
  tips?: string[];
}

export type ThemeName = 'meadow' | 'cave' | 'dusk' | 'circuit' | 'doomsday';

/** Theme colours + which tile textures to draw. */
export interface Theme {
  sky: number;
  hillFar: number;
  hillNear: number;
  cloud: number;
  accent: number;
  /** Optional neon grid colour drawn behind the hills (circuit worlds). */
  grid?: number;
  /** Which tile art set to draw solids with. Defaults to grass and dirt. */
  tiles?: 'grass' | 'circuit';
  /** Falling ash and a burning sun (World 3). */
  ash?: boolean;
}

/** Payloads for the global event bus. Add your own events here. */
export interface GameEvents {
  'coins:changed': { coins: number };
  'lives:changed': { lives: number };
  'score:changed': { score: number };
  'level:started': {
    levelId: string;
    name: string;
    hint?: string;
    lives: number;
    coins: number;
    score: number;
  };
  'level:complete': { levelId: string; coins: number; score: number; lives: number };
  'game:over': { levelId: string; coins: number; score: number };
  toast: { text: string };
  'bit:changed': { bit: BitValue };
  'fragments:changed': { got: number; total: number };
  'gate:opened': { levelId: string };
  'checkpoint:reached': { x: number; y: number };
  'player:jumped': { x: number; y: number };
  'deaths:changed': { deaths: number };
  'oracle:status': { online: boolean };
  'tuning:changed': { key: string; value: number };
}

/** Result handed to the ResultScene. */
export interface RunResult {
  outcome: 'complete' | 'gameover';
  levelId: string;
  coins: number;
  score: number;
  lives: number;
  /** Milliseconds spent on the level (complete runs only). */
  timeMs?: number;
  /** Deaths on this level during the run. */
  deaths?: number;
}

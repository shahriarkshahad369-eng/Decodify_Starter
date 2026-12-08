import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { createEntity } from '@/core/Registry';
import { TEX } from '@/core/textures';
import { SIG } from '@/core/signalTextures';
import { resolveTheme } from '@/config/theme';
import { levelHeight, levelWidth, kindForChar } from '@/data/legend';
import { Spring } from '@/entities/Spring';
import { Spikes } from '@/entities/Spikes';
import { tileCenter } from '@/utils/math';
import type { GameScene } from '@/scenes/GameScene';
import type { Goal } from '@/entities/Goal';
import type { BitValue, LevelDef, TileKind } from '@/types';

/** One Bit-Flip tile: its art plus its own static body. */
interface BitTile {
  image: Phaser.GameObjects.Image;
  body: Phaser.Physics.Arcade.StaticBody;
}

/**
 * Turns a level definition into a playable world.
 *
 * Responsibilities:
 *  - draw tiles
 *  - build *merged* static bodies for solid and one-way runs
 *  - place objects through the entity registry
 *  - answer `isSolidAt()` for enemies and other systems
 *
 * It knows nothing about the player, HUD, or scoring.
 */
export class LevelManager {
  readonly tileSize: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly widthPx: number;
  readonly heightPx: number;

  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly oneways: Phaser.Physics.Arcade.StaticGroup;

  goal?: Goal;

  /** Bit-Flip tiles, by the bit value that makes them solid. */
  readonly bits: Record<BitValue, Phaser.Physics.Arcade.StaticGroup>;
  private bitTiles: Record<BitValue, BitTile[]> = { 0: [], 1: [] };
  /** Tiles that should be solid but are waiting for the player to step out. */
  private pendingBits: BitTile[] = [];
  private activeBit: BitValue = 0;

  private solidGrid = new Set<string>();
  private spawned: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: GameScene,
    private def: LevelDef,
  ) {
    this.tileSize = def.tileSize ?? GAME.TILE_SIZE;
    this.widthTiles = levelWidth(def);
    this.heightTiles = levelHeight(def);
    this.widthPx = this.widthTiles * this.tileSize;
    this.heightPx = this.heightTiles * this.tileSize;

    this.solids = scene.physics.add.staticGroup();
    this.oneways = scene.physics.add.staticGroup();
    this.bits = { 0: scene.physics.add.staticGroup(), 1: scene.physics.add.staticGroup() };
  }

  /** True when the level uses Bit-Flip tiles at all. */
  get hasBits(): boolean {
    return this.bitTiles[0].length + this.bitTiles[1].length > 0;
  }

  get bit(): BitValue {
    return this.activeBit;
  }

  /**
   * Make `bit` the solid set. A tile that would materialise inside the player
   * stays ghosted until they leave it, so a flip can never trap or crush you.
   */
  setBit(bit: BitValue, avoid?: Phaser.Physics.Arcade.Body): void {
    this.activeBit = bit;
    this.pendingBits = [];
    const off: BitValue = bit === 0 ? 1 : 0;
    for (const tile of this.bitTiles[off]) this.applyBit(tile, false);
    for (const tile of this.bitTiles[bit]) {
      if (avoid && this.overlaps(tile.body, avoid)) {
        this.applyBit(tile, false);
        tile.image.setAlpha(0.6);
        this.pendingBits.push(tile);
      } else {
        this.applyBit(tile, true);
      }
    }
  }

  /** Call every frame: solidify pending tiles once the player has left them. */
  updatePending(avoid: Phaser.Physics.Arcade.Body): void {
    if (this.pendingBits.length === 0) return;
    this.pendingBits = this.pendingBits.filter((tile) => {
      if (this.overlaps(tile.body, avoid)) return true;
      this.applyBit(tile, true);
      return false;
    });
  }

  private overlaps(a: Phaser.Physics.Arcade.StaticBody, b: Phaser.Physics.Arcade.Body): boolean {
    return a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y;
  }

  private applyBit(tile: BitTile, solid: boolean): void {
    tile.body.enable = solid;
    tile.image.setAlpha(solid ? 1 : 0.18);
  }

  build(): void {
    this.buildTiles();
    this.buildBodies();
    this.spawnObjects();

    this.scene.physics.world.setBounds(0, 0, this.widthPx, this.heightPx);
  }

  /** Tile coordinates -> centre of that tile, in pixels. */
  tileToWorld(tx: number, ty: number): { x: number; y: number } {
    return { x: tileCenter(tx, this.tileSize), y: tileCenter(ty, this.tileSize) };
  }

  /** Is the tile under this world position solid? Used for ledge detection. */
  isSolidAt(px: number, py: number): boolean {
    const col = Math.floor(px / this.tileSize);
    const row = Math.floor(py / this.tileSize);
    return this.solidGrid.has(`${col},${row}`);
  }

  private kindAt(x: number, y: number): TileKind | null {
    const row = this.def.map[y];
    if (!row) return null;
    const char = row[x] ?? '.';
    return kindForChar(this.def, char);
  }

  private buildTiles(): void {
    const circuit = resolveTheme(this.def.theme).tiles === 'circuit';
    for (let y = 0; y < this.heightTiles; y++) {
      for (let x = 0; x < this.widthTiles; x++) {
        const kind = this.kindAt(x, y);
        if (!kind) continue;

        const px = tileCenter(x, this.tileSize);
        const py = tileCenter(y, this.tileSize);

        switch (kind) {
          case 'solid': {
            this.solidGrid.add(`${x},${y}`);
            const exposedTop = this.kindAt(x, y - 1) !== 'solid';
            const top = circuit ? SIG.circuitTop : TEX.tileGrass;
            const fill = circuit ? SIG.circuit : TEX.tileDirt;
            this.scene.add.image(px, py, exposedTop ? top : fill).setDepth(DEPTH.tiles);
            break;
          }
          case 'bit0':
          case 'bit1': {
            const bit: BitValue = kind === 'bit0' ? 0 : 1;
            const image = this.scene.add
              .image(px, py, bit === 0 ? SIG.bit0 : SIG.bit1)
              .setDepth(DEPTH.tiles);
            const rect = this.scene.add.rectangle(px, py, this.tileSize, this.tileSize, 0, 0);
            this.scene.physics.add.existing(rect, true);
            this.bits[bit].add(rect);
            const tile = { image, body: rect.body as Phaser.Physics.Arcade.StaticBody };
            this.bitTiles[bit].push(tile);
            this.applyBit(tile, bit === 0);
            break;
          }
          case 'oneway':
            this.scene.add.image(px, py, TEX.tileOneway).setDepth(DEPTH.oneway);
            break;
          case 'spike':
            this.spawned.push(new Spikes(this.scene, px, py));
            break;
          case 'spring':
            this.spawned.push(new Spring(this.scene, px, py));
            break;
        }
      }
    }
  }

  /**
   * One body per contiguous run of tiles, not one per tile. Fewer bodies means
   * fewer collision checks and no "catching" on seams between tiles.
   */
  private buildBodies(): void {
    for (let y = 0; y < this.heightTiles; y++) {
      this.buildRunsInRow(y, 'solid', false);
      this.buildRunsInRow(y, 'oneway', true);
    }
  }

  private buildRunsInRow(y: number, kind: TileKind, oneWay: boolean): void {
    let runStart = -1;

    const close = (endExclusive: number) => {
      if (runStart < 0) return;
      const count = endExclusive - runStart;
      const width = count * this.tileSize;
      const cx = runStart * this.tileSize + width / 2;
      const cy = y * this.tileSize + this.tileSize / 2;

      const rect = this.scene.add.rectangle(cx, cy, width, this.tileSize, 0x000000, 0);
      this.scene.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      if (oneWay) {
        // Only the top face collides: jump up through it, stand on top.
        body.checkCollision.down = false;
        body.checkCollision.left = false;
        body.checkCollision.right = false;
        this.oneways.add(rect);
      } else {
        this.solids.add(rect);
      }
      runStart = -1;
    };

    for (let x = 0; x <= this.widthTiles; x++) {
      const matches = x < this.widthTiles && this.kindAt(x, y) === kind;
      if (matches && runStart < 0) runStart = x;
      if (!matches) close(x);
    }
  }

  private spawnObjects(): void {
    for (const spec of this.def.objects ?? []) {
      const world = {
        ...spec,
        x: tileCenter(spec.x, this.tileSize),
        y: tileCenter(spec.y, this.tileSize),
      };

      const object = createEntity(this.scene, world);
      if (!object) continue;
      this.spawned.push(object);

      if (spec.type === 'goal') this.goal = object as Goal;
    }
  }
}

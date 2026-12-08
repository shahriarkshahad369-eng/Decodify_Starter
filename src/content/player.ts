import { Player } from '@/entities/Player';
import { TUNING } from '@/config/physics';
import type { GameScene } from '@/scenes/GameScene';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR CHARACTER LIVES HERE                                       │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * The hero sheet is 8 frames of 32×32 in this order:
 *
 *   0 idle | 1 2 3 4 run | 5 jump | 6 fall | 7 hurt
 *
 * To use your own art:
 *   1. draw/save a PNG with that exact layout (256×32)
 *   2. load it in PreloadScene:  this.load.spritesheet('my-hero', 'assets/hero.png', { frameWidth: 32, frameHeight: 32 })
 *   3. set `texture: 'my-hero'` below
 *
 * To change abilities, subclass Player and return it from `createPlayer`.
 * docs/EXTENDING.md walks through both.
 */
export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  // The hero art is redrawn in code as the Signal Lost courier (challenge 4,
  // Path A): see drawHero in src/core/textures.ts.
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

/**
 * The Courier: the Signal Lost hero (challenges 8 and 10C).
 *
 * One "overclock" air jump, refilled on landing, slightly weaker than a ground
 * jump. Like every jump, it flips the Bit-Flip blocks, so in World 2 it is a
 * tool as much as a movement upgrade: jump, then air-jump to flip the bits
 * back before you land.
 */
export class Courier extends Player {
  private airJumps = 1;

  override update(time: number, delta: number): void {
    // `blocked.down` comes from the physics step that ran just before this.
    if (this.body.blocked.down) this.airJumps = 1;
    super.update(time, delta);
  }

  protected override tryAirJump(): boolean {
    if (this.airJumps <= 0 || this.dead) return false;
    this.airJumps -= 1;
    this.body.setVelocityY(-TUNING.jumpVelocity * 0.85);
    // A quick squash so the air jump reads clearly.
    this.scene.tweens.add({ targets: this, scaleX: 1.25, scaleY: 0.8, duration: 70, yoyo: true });
    return true;
  }
}

/** The factory the game calls to create the hero. */
export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new Courier(scene, x, y, PLAYER_SPEC);
}

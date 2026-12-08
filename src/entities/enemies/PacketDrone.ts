import { GAME } from '@/config/game';
import { SIG } from '@/core/signalTextures';
import { Enemy } from '@/entities/Enemy';
import type { GameScene } from '@/scenes/GameScene';

export interface PacketDroneOptions {
  /** Horizontal patrol distance either side of the spawn, tiles. */
  range?: number;
  /** Vertical bob height, tiles. */
  amp?: number;
  /** Patrol speed, px/s. */
  speed?: number;
}

/**
 * A flying enemy that patrols a corridor of air on a sine wave. It ignores
 * gravity, so it guards gaps and Bit-Flip bridges rather than the floor.
 * Stomp it from above like any other enemy.
 */
export class PacketDrone extends Enemy {
  private readonly homeX: number;
  private readonly homeY: number;
  private readonly range: number;
  private readonly amp: number;
  private dir = -1;
  private phase = Math.random() * Math.PI * 2;

  constructor(scene: GameScene, x: number, y: number, options: PacketDroneOptions = {}) {
    super(scene, x, y, SIG.drone, 0);
    this.homeX = x;
    this.homeY = y;
    this.range = Math.max(0, options.range ?? 3) * GAME.TILE_SIZE;
    this.amp = Math.max(0, options.amp ?? 0.6) * GAME.TILE_SIZE;
    this.speed = Math.max(10, options.speed ?? 70);
    this.points = 200;

    scene.groups.enemies.add(this);
    // The enemies group applies gravity on add, so turn it off afterwards.
    this.body.setAllowGravity(false);
    this.body.setSize(22, 16);
    this.body.setOffset(5, 10);
    this.play('drone-fly');
  }

  protected tick(_time: number, delta: number): void {
    if (this.x < this.homeX - this.range || this.body.blocked.left) this.dir = 1;
    if (this.x > this.homeX + this.range || this.body.blocked.right) this.dir = -1;
    this.phase += (delta / 1000) * 3;

    this.setVelocityX(this.range > 0 ? this.dir * this.speed : 0);
    // Steer toward the sine target instead of teleporting, so collisions stay sane.
    const targetY = this.homeY + Math.sin(this.phase) * this.amp;
    this.setVelocityY((targetY - this.y) * 6);
    this.setFlipX(this.dir > 0);
  }
}

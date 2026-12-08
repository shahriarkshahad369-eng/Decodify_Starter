import { registerEntity } from '@/core/Registry';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { Walker } from '@/entities/enemies/Walker';
import { PacketDrone } from '@/entities/enemies/PacketDrone';
import { CipherGate } from '@/entities/signal/CipherGate';
import { Fragment } from '@/entities/signal/Fragment';
import { Relay } from '@/entities/signal/Relay';
import { SIG } from '@/core/signalTextures';
import { oracleLines } from '@/ai/oracle';
import { gameState } from '@/systems/GameState';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------- SIGNAL LOST (our content) */

/** A data fragment. Collect them all to decode the level's Cipher Gate. */
registerEntity('fragment', (scene, spec) => new Fragment(scene, spec.x, spec.y));

/** A gate that opens when enough fragments are decoded. Optional `required`. */
registerEntity('gate.cipher', (scene, spec) => {
  const required = typeof spec.required === 'number' ? spec.required : undefined;
  return new CipherGate(scene, spec.x, spec.y, required);
});

/** A relay checkpoint. Lit if it is the relay the player respawned at. */
registerEntity('relay', (scene, spec) => {
  const cp = gameState.checkpoint;
  const lit = !!cp && cp.levelId === scene.levelDef.id && cp.x === spec.x && cp.y === spec.y;
  return new Relay(scene, spec.x, spec.y, lit);
});

/** A flying sine-wave patrol enemy. Options: `range`, `amp` (tiles), `speed`. */
registerEntity(
  'enemy.drone',
  (scene, spec) =>
    new PacketDrone(scene, spec.x, spec.y, {
      range: typeof spec.range === 'number' ? spec.range : undefined,
      amp: typeof spec.amp === 'number' ? spec.amp : undefined,
      speed: typeof spec.speed === 'number' ? spec.speed : undefined,
    }),
);

/**
 * The ORACLE: an NPC whose dialogue is written live by an LLM when a gateway
 * is reachable. The JSON `lines` are the offline fallback and show instantly;
 * AI lines replace them only if and when they arrive. See src/ai/oracle.ts.
 */
registerEntity('npc.oracle', (scene, spec) => {
  const fallback = Array.isArray(spec.lines) ? spec.lines.map(String) : ['...signal weak...'];
  const npc = new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'ORACLE'),
    lines: fallback,
    texture: SIG.oracle,
  });
  scene.tweens.add({
    targets: npc,
    y: npc.y - 4,
    duration: 900,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  });
  void oracleLines(scene.levelDef, fallback).then((lines) => {
    if (npc.active) npc.setLines(lines);
  });
  return npc;
});

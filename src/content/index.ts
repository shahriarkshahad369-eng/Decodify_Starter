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
import { Glitch } from '@/entities/enemies/Glitch';
import { DataChip } from '@/entities/signal/DataChip';
import { oracleLines } from '@/ai/oracle';
import { gameState } from '@/systems/GameState';
import { DoomWall } from '@/entities/doomsday/DoomWall';
import { LoopGate } from '@/entities/doomsday/LoopGate';
import { AshWraith } from '@/entities/doomsday/AshWraith';
import { DoomDirector } from '@/entities/doomsday/DoomDirector';
import { EmberImp } from '@/entities/doomsday/EmberImp';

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

/** A data chip: a rare coin worth 100 points (challenge 6). */
registerEntity('chip', (scene, spec) => new DataChip(scene, spec.x, spec.y));

/** GLITCH, the one recurring rival (challenge 10B). */
registerEntity('enemy.glitch', (scene, spec) => new Glitch(scene, spec.x, spec.y));

/**
 * The cast (challenge 10A): three characters, three voices.
 *   - ORACLE: cryptic AI terminal (registered below, AI-voiced when online)
 *   - Patch: a tired network engineer, practical tips
 *   - Byte: an over-excited scout who has mapped the sector
 * JSON `lines` override the defaults. Both react once a gate opens.
 */
function castMember(type: string, name: string, tint: number, lines: string[]): void {
  registerEntity(type, (scene, spec) =>
    new Npc(scene, spec.x, spec.y, {
      name,
      lines: Array.isArray(spec.lines) ? spec.lines.map(String) : lines,
    }).setTint(tint),
  );
}

castMember('npc.patch', 'Patch', 0xffc48a, [
  'Patch here. I keep this network running. Mostly.',
  'Bits flip when you jump. Plan your hops.',
]);
castMember('npc.byte', 'Byte', 0x9fe6ff, [
  'Byte! Scout! I mapped this whole sector!',
  'The map is mostly arrows. Go right.',
]);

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

/* ------------------------------------------------ WORLD 3: DOOMSDAY */

/** Ash, the last survivor: a prophet who has watched the network end before. */
castMember('npc.prophet', 'Ash', 0xff8a5c, [
  'Ash. Survivor. The network is ending, courier.',
  'The red wall behind you eats everything. Keep moving.',
  'Reach the LOOP gate and the end begins again. Faster.',
  'Watch the sky: a red shadow means a meteor.',
  'Grey wraiths are ghosts until they glow. Stomp them then.',
  'Every loop the threat rises. Nobody escapes. You only get further.',
]);

/** The Doom Wall: chases from the left, faster every loop. One per level. */
registerEntity('enemy.doomwall', (scene, spec) => {
  if (gameState.levelDeaths === 0 && !gameState.checkpoint) DoomWall.loops = 0;
  return new DoomWall(scene, spec.x);
});

/** The gate at the end of World 3 that loops the run back to the start. */
registerEntity('portal.loop', (scene, spec) => new LoopGate(scene, spec.x, spec.y));
registerEntity('enemy.wraith', (scene, spec) => new AshWraith(scene, spec.x, spec.y));
registerEntity('enemy.imp', (scene, spec) => new EmberImp(scene, spec.x, spec.y));
registerEntity('doom.director', (scene) => new DoomDirector(scene));

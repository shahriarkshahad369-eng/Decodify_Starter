/**
 * The ORACLE: Decodify's optional AI layer.
 *
 * Two features, both strictly additive:
 *   1. `oracleLines` – in-character dialogue for the ORACLE NPC, written for
 *      the current level.
 *   2. `oracleHint`  – an adaptive tip after the player dies repeatedly in
 *      the same level.
 *
 * Offline behaviour (what judges test):
 *   - With no `VITE_AI_BASE_URL` in `.env.local`, no request is ever sent.
 *   - Every call goes through `ask`/`askLines`, which resolve `null` on any
 *     failure (no gateway, CORS, timeout, bad status, empty reply).
 *   - `null` means "use the authored text": the NPC keeps its JSON lines and
 *     hints come from the level's `tips` array, then a generic pool.
 *   - After one failure the ORACLE stops asking for 60 s, so a player dying
 *     over and over never queues up requests.
 *   - Nothing here is awaited inside the game loop.
 */
import { aiConfigured, ask, askLines } from '@/ai/client';
import { bus } from '@/core/EventBus';
import type { LevelDef } from '@/types';

const OFFLINE_BACKOFF_MS = 60_000;

const PERSONA = `You are ORACLE, a cryptic but kind AI living inside a corrupted network in a
2D platformer called Decodify. The player is a courier decoding their way to the core.
Mechanics you may reference: Bit-Flip blocks (every jump swaps which set, 0 or 1, is solid),
data fragments that unlock the Cipher Gate, relay checkpoints, flying packet drones you can stomp,
springs, and spikes. Speak in short lines, max 14 words each, no quotes, no numbering, no emoji.`;

const GENERIC_TIPS = [
  'Every jump flips the bits. Count your jumps before you leap.',
  'Jumping in place flips the world without moving you.',
  'Springs launch you without flipping the bits.',
  'Touch a relay: you respawn there with your fragments banked.',
  'Drones drift in a wave. Stomp them on the way down.',
];

let offlineUntil = 0;
let online: boolean | null = null;
const lineCache = new Map<string, string[]>();
const tipCursor = new Map<string, number>();

function report(isOnline: boolean): void {
  if (!isOnline) offlineUntil = Date.now() + OFFLINE_BACKOFF_MS;
  if (online === isOnline) return;
  online = isOnline;
  bus.emit('oracle:status', { online: isOnline });
}

/** Last known gateway state: true, false, or null if never asked. */
export function oracleOnline(): boolean | null {
  return online;
}

function canAsk(): boolean {
  if (!aiConfigured()) {
    report(false);
    return false;
  }
  return Date.now() >= offlineUntil;
}

/** Keep only short, printable lines; reject anything that looks like junk. */
export function cleanLines(lines: string[] | null, max = 3): string[] | null {
  if (!lines) return null;
  const cleaned = lines
    .map((line) => line.replace(/^["'`]+|["'`]+$/g, '').trim())
    .filter((line) => line.length >= 3 && line.length <= 110)
    .slice(0, max);
  return cleaned.length > 0 ? cleaned : null;
}

/**
 * Dialogue for the ORACLE NPC in this level. Resolves with AI lines, or with
 * `fallback` when the gateway is unavailable. Results are cached per level so
 * restarts do not re-ask.
 */
export async function oracleLines(level: LevelDef, fallback: string[]): Promise<string[]> {
  const cached = lineCache.get(level.id);
  if (cached) return cached;
  if (!canAsk()) return fallback;

  const lines = cleanLines(
    await askLines(
      `The player just entered level "${level.name}". Level hint: "${level.hint ?? 'none'}".
Write exactly three lines of ORACLE dialogue that foreshadow this level's challenge.`,
      { system: PERSONA, temperature: 0.8 },
    ),
  );

  report(lines !== null);
  if (!lines) return fallback;
  lineCache.set(level.id, lines);
  return lines;
}

/** The next authored tip for a level: its own `tips` first, then generic ones. */
export function fallbackTip(level: LevelDef): string {
  const pool = [...(level.tips ?? []), ...GENERIC_TIPS];
  const index = tipCursor.get(level.id) ?? 0;
  tipCursor.set(level.id, index + 1);
  return pool[index % pool.length];
}

/**
 * An adaptive hint for a player who keeps dying. Always resolves with a
 * usable string: an AI tip when online, an authored tip otherwise.
 */
export async function oracleHint(level: LevelDef, deaths: number): Promise<string> {
  if (!canAsk()) return fallbackTip(level);

  const text = await ask(
    `The player has died ${deaths} times in level "${level.name}".
Level hint: "${level.hint ?? 'none'}". Authored tips: ${JSON.stringify(level.tips ?? [])}.
Give ONE encouraging, concrete tip in at most 18 words.`,
    { system: PERSONA, temperature: 0.6 },
  );

  const line = cleanLines(text ? [text.split(/\r?\n/)[0]] : null, 1)?.[0] ?? null;
  report(line !== null);
  return line ?? fallbackTip(level);
}

/** Tests only. */
export function resetOracle(): void {
  offlineUntil = 0;
  online = null;
  lineCache.clear();
  tipCursor.clear();
}

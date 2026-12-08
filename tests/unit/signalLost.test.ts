import { beforeEach, describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';
import { SaveManager, type StorageLike } from '@/systems/SaveManager';
import { validateLevel } from '@/utils/validateLevel';
import { formatTime } from '@/utils/math';
import { cleanLines, fallbackTip, oracleHint, oracleLines, resetOracle } from '@/ai/oracle';
import type { LevelDef } from '@/types';
import level21 from '@/levels/world2/2-1.json';
import level22 from '@/levels/world2/2-2.json';
import level23 from '@/levels/world2/2-3.json';

const WORLD2 = [level21, level22, level23] as unknown as LevelDef[];

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('Signal Lost levels', () => {
  it.each(WORLD2.map((l) => [l.id, l] as const))('%s is valid', (_id, level) => {
    const { errors, warnings } = validateLevel(level, `${level.id}.json`);
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('every Signal Lost level uses Bit-Flip blocks and has authored ORACLE tips', () => {
    for (const level of WORLD2) {
      const chars = level.map.join('');
      expect(chars).toMatch(/[01]/);
      expect(level.tips?.length ?? 0).toBeGreaterThan(0);
    }
  });

  it('only uses object types that src/content registers', () => {
    const known = new Set([
      'coin',
      'goal',
      'enemy.walker',
      'platform.moving',
      'npc.keeper',
      'fragment',
      'gate.cipher',
      'relay',
      'enemy.drone',
      'enemy.glitch',
      'npc.oracle',
      'npc.patch',
      'npc.byte',
      'chip',
    ]);
    for (const level of WORLD2) {
      for (const object of level.objects ?? []) expect(known).toContain(object.type);
    }
  });

  it('has exactly one GLITCH rival across the whole world', () => {
    const rivals = WORLD2.flatMap((l) => l.objects ?? []).filter((o) => o.type === 'enemy.glitch');
    expect(rivals).toHaveLength(1);
  });

  it('levels with a cipher gate also contain fragments to open it', () => {
    for (const level of WORLD2) {
      const types = (level.objects ?? []).map((o) => o.type);
      if (types.includes('gate.cipher')) {
        expect(types.filter((t) => t === 'fragment').length).toBeGreaterThan(0);
      }
    }
  });
});

describe('Bit-Flip validation', () => {
  const base = {
    id: 't',
    world: 2,
    name: 'T',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid', '0': 'bit0', '1': 'bit1' },
    map: ['#####', '#...#', '#...#', '#####'],
    objects: [{ type: 'goal', x: 3, y: 2 }],
  };

  it('accepts bit0 and bit1 tiles', () => {
    expect(validateLevel({ ...base, map: ['#####', '#.01#', '#...#', '#####'] }).errors).toEqual(
      [],
    );
  });

  it('rejects a spawn inside a bit0 tile (solid when the level starts)', () => {
    const { errors } = validateLevel({ ...base, map: ['#####', '#0..#', '#...#', '#####'] });
    expect(errors.join('\n')).toContain('inside a solid tile');
  });

  it('allows a spawn inside a bit1 tile (a ghost when the level starts)', () => {
    const { errors } = validateLevel({ ...base, map: ['#####', '#1..#', '#...#', '#####'] });
    expect(errors).toEqual([]);
  });
});

describe('relay checkpoints and fragments', () => {
  beforeEach(() => gameState.reset());

  it('banks fragments at a relay so they survive a death', () => {
    gameState.startRun('2-2');
    gameState.collectFragment('a');
    gameState.reachCheckpoint({ levelId: '2-2', x: 10, y: 20, bit: 1 });
    gameState.collectFragment('b');
    gameState.loseLife();
    gameState.startLevel('2-2'); // the scene restarts after a death
    expect(gameState.isFragmentSecured('a')).toBe(true);
    expect(gameState.isFragmentSecured('b')).toBe(false);
    expect(gameState.checkpoint).toMatchObject({ x: 10, y: 20, bit: 1 });
    expect(gameState.levelDeaths).toBe(1);
  });

  it('forgets the checkpoint when moving to another level or starting a new run', () => {
    gameState.startRun('2-2');
    gameState.reachCheckpoint({ levelId: '2-2', x: 1, y: 1, bit: 0 });
    gameState.startLevel('2-3');
    expect(gameState.checkpoint).toBeNull();
    gameState.reachCheckpoint({ levelId: '2-3', x: 1, y: 1, bit: 0 });
    gameState.startRun('2-3');
    expect(gameState.checkpoint).toBeNull();
  });

  it('a relay restores a life, capped at three', () => {
    gameState.startRun('2-1');
    expect(gameState.gainLife()).toBe(false);
    gameState.loseLife();
    expect(gameState.gainLife()).toBe(true);
    expect(gameState.lives).toBe(3);
  });
});

describe('ORACLE offline fallback', () => {
  beforeEach(() => resetOracle());

  it('uses authored lines when no gateway is configured', async () => {
    const level = WORLD2[0];
    await expect(oracleLines(level, ['authored'])).resolves.toEqual(['authored']);
  });

  it('gives authored tips, level-specific first, cycling', async () => {
    const level = WORLD2[0];
    const first = await oracleHint(level, 3);
    expect(first).toBe(level.tips?.[0]);
    expect(fallbackTip(level)).toBe(level.tips?.[1]);
  });

  it('cleans model output into short lines and rejects junk', () => {
    expect(cleanLines(['"Hello there"', 'x', 'A'.repeat(200), 'Fine line'])).toEqual([
      'Hello there',
      'Fine line',
    ]);
    expect(cleanLines(null)).toBeNull();
    expect(cleanLines(['', 'no'])).toBeNull();
  });
});

describe('timers and best times', () => {
  it('formats ms as m:ss.t', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(83_450)).toBe('1:23.4');
  });

  it('keeps the fastest clear time', () => {
    const save = new SaveManager(memoryStorage());
    save.recordBest('2-1', { coins: 1, score: 10, timeMs: 5000 });
    save.recordBest('2-1', { coins: 0, score: 5, timeMs: 7000 });
    save.recordBest('2-1', { coins: 2, score: 5, timeMs: 4000 });
    expect(save.bestFor('2-1')).toEqual({ coins: 2, score: 10, timeMs: 4000 });
  });
});

describe('restarting a level', () => {
  beforeEach(() => gameState.reset());

  it('refills hearts and rolls score and coins back to the level start', () => {
    gameState.startRun('1-1');
    gameState.addScore(200); // earned on 1-1
    gameState.startLevel('1-2');
    gameState.addCoin();
    gameState.addScore(50);
    gameState.loseLife();
    gameState.loseLife();
    gameState.restartLevel(true);
    expect(gameState.lives).toBe(3);
    expect(gameState.score).toBe(200);
    expect(gameState.coins).toBe(0);
    expect(gameState.levelDeaths).toBe(0);
  });

  it('restart from a relay keeps the relay but still refills hearts', () => {
    gameState.startRun('2-2');
    gameState.reachCheckpoint({ levelId: '2-2', x: 10, y: 20, bit: 0 });
    gameState.loseLife();
    gameState.restartLevel(false);
    expect(gameState.lives).toBe(3);
    expect(gameState.checkpoint).not.toBeNull();
    gameState.restartLevel(true);
    expect(gameState.checkpoint).toBeNull();
  });
});

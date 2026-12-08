import type { Theme, ThemeName } from '@/types';

/**
 * Visual themes. A level picks one with `"theme": "cave"`.
 *
 * Colours are plain numbers so you can pass them straight to Phaser.
 * Add a theme here and it is instantly usable in any level JSON.
 */
export const THEMES: Record<ThemeName, Theme> = {
  meadow: {
    sky: 0x7dc4e8,
    hillFar: 0x9fd39a,
    hillNear: 0x6fb56a,
    cloud: 0xf6fbff,
    accent: 0x3f8f4a,
  },
  cave: {
    sky: 0x191a2b,
    hillFar: 0x2b2d46,
    hillNear: 0x3a3d5c,
    cloud: 0x4b4e73,
    accent: 0x8f7bd8,
  },
  dusk: {
    sky: 0x3b2b57,
    hillFar: 0x5b3f74,
    hillNear: 0x7c4f7e,
    cloud: 0xf0b8a8,
    accent: 0xe38f5c,
  },
  /** Signal Lost: a corrupted network drawn in neon on deep navy. */
  circuit: {
    sky: 0x070b1a,
    hillFar: 0x0f1a33,
    hillNear: 0x15244a,
    cloud: 0x1d3466,
    accent: 0x3ff0d0,
    grid: 0x1c3a6b,
    tiles: 'circuit',
  },
  /** World 3: a burning sky over a collapsing network. */
  doomsday: {
    sky: 0x2a0a0a,
    hillFar: 0x4a1410,
    hillNear: 0x6b1d12,
    cloud: 0x3a1a1a,
    accent: 0xff6a2a,
    grid: 0x5a1a12,
    tiles: 'circuit',
    ash: true,
  },
};

export function resolveTheme(name?: string): Theme {
  if (name && name in THEMES) return THEMES[name as ThemeName];
  return THEMES.meadow;
}

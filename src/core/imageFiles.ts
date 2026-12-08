import { HERO_FRAME_SIZE, TEX } from '@/core/textures';
import { SIG } from '@/core/signalTextures';

/**
 * The game's art as real files in public/images, one PNG per texture key.
 *
 * BootScene loads these first. Any file that is missing or broken is simply
 * skipped, and `createGameTextures` then draws that texture in code instead,
 * so deleting public/images still leaves a fully playable game.
 *
 * `frame` marks a horizontal strip that is sliced into square frames.
 */
export interface ImageFile {
  key: string;
  frame?: number;
}

export const IMAGE_FILES: ImageFile[] = [
  { key: TEX.hero, frame: HERO_FRAME_SIZE },
  { key: TEX.walker, frame: 32 },
  { key: TEX.npc },
  { key: TEX.coin },
  { key: TEX.goal },
  { key: TEX.spring },
  { key: TEX.spike },
  { key: TEX.platform },
  { key: TEX.particle },
  { key: TEX.tileGrass },
  { key: TEX.tileDirt },
  { key: TEX.tileOneway },
  { key: SIG.circuit },
  { key: SIG.circuitTop },
  { key: SIG.bit0 },
  { key: SIG.bit1 },
  { key: SIG.fragment },
  { key: SIG.gate },
  { key: SIG.relay, frame: 32 },
  { key: SIG.drone, frame: 32 },
  { key: SIG.oracle },
  { key: SIG.spark },
  { key: SIG.chip },
];

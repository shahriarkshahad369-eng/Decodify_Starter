import { SIG } from '@/core/signalTextures';
import { Coin } from '@/entities/Coin';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A data chip: a rarer coin hidden off the main path. It rides the coin
 * pipeline (counter, pop animation) but is worth 10 + 90 = 100 points.
 */
export class DataChip extends Coin {
  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y);
    this.setTexture(SIG.chip);
    this.bonusScore = 90;
  }
}

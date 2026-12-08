import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

export interface NpcOptions {
  name: string;
  lines: string[];
  /** Optional texture key. Defaults to the built-in robot. */
  texture?: string;
}

/**
 * A friendly NPC with a speech bubble.
 *
 * This is the smallest possible "my own content" example: give it a name and
 * some lines in level JSON and it is alive. See docs/CHALLENGES.md.
 */
export class Npc extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  readonly npcName: string;
  private lines: string[];
  private lineIndex = 0;
  /** Last time (scene ms) the player was standing in this NPC's range. */
  private lastNearAt = -Infinity;
  private bubble?: Phaser.GameObjects.Text;
  private bubbleLine = -1;
  private label: Phaser.GameObjects.Text;

  constructor(scene: GameScene, x: number, y: number, options: NpcOptions) {
    super(scene, x, y, options.texture ?? TEX.npc);
    this.npcName = options.name;
    this.lines = options.lines.length > 0 ? options.lines : ['...'];

    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.npcs);
    this.body.setSize(26, 28);
    this.body.setOffset(3, 4);
    scene.groups.npcs.add(this);

    this.label = scene.add
      .text(x, y + 19, this.npcName, {
        fontFamily: GAME.FONT,
        fontSize: '11px',
        color: '#dbe7ff',
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.npcs);

    this.once('destroy', () => {
      this.label.destroy();
      this.bubble?.destroy();
    });
  }

  /**
   * Replace the dialogue and restart at the first line.
   *
   * Use this for dynamic dialogue: give the NPC fallback lines in level JSON,
   * then swap in generated lines when (and if) they arrive. See docs/AI.md.
   */
  setLines(lines: string[]): void {
    if (lines.length === 0) return;
    this.lines = lines;
    this.lineIndex = 0;
    if (this.bubble) this.showBubble();
  }

  /**
   * Called every frame the player overlaps the NPC. Shows the current line and
   * keeps it up while the player stays close. It does not advance by itself:
   * the player jumps to hear the next line (see `advance`).
   */
  talk(time: number): void {
    this.lastNearAt = time;
    if (!this.bubble || this.bubbleLine !== this.lineIndex) this.showBubble();
  }

  /** True if the player was beside this NPC within the last moment. */
  isNear(time: number): boolean {
    return time - this.lastNearAt < 400;
  }

  /** The player jumped beside the NPC: move on to the next line. */
  advance(time: number): void {
    if (!this.isNear(time) || !this.bubble) return;
    this.lineIndex = (this.lineIndex + 1) % this.lines.length;
    this.showBubble();
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    // Hide the bubble a little after the player walks away.
    if (this.bubble && time - this.lastNearAt > 900) this.hideBubble();
  }

  private showBubble(): void {
    this.bubble?.destroy();
    const line = this.lines[this.lineIndex % this.lines.length];
    const more =
      this.lines.length > 1
        ? `\n(${this.lineIndex + 1}/${this.lines.length}  jump for next)`
        : '';

    const bubble = this.scene.add
      .text(this.x, this.y - 24, line + more, {
        fontFamily: GAME.FONT,
        fontSize: '12px',
        color: '#0d1117',
        backgroundColor: '#f4f8ff',
        padding: { x: 8, y: 6 },
        align: 'center',
        wordWrap: { width: 200 },
      })
      .setOrigin(0.5, 1)
      .setDepth(DEPTH.npcs + 1)
      .setAlpha(0);

    this.bubble = bubble;
    this.bubbleLine = this.lineIndex;

    this.scene.tweens.add({
      targets: bubble,
      alpha: 1,
      y: bubble.y - 6,
      duration: 140,
      ease: 'Back.easeOut',
    });
  }

  private hideBubble(): void {
    const bubble = this.bubble;
    if (!bubble) return;
    this.bubble = undefined;
    this.bubbleLine = -1;
    this.scene.tweens.add({
      targets: bubble,
      alpha: 0,
      duration: 200,
      onComplete: () => bubble.destroy(),
    });
  }
}

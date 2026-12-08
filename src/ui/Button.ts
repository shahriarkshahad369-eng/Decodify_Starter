import Phaser from 'phaser';
import { GAME } from '@/config/game';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  /** Draw depth; defaults above menu overlays. */
  depth?: number;
  onClick: () => void;
}

/**
 * A small labelled button used by the menus. Box + text in a container, with
 * hover/press feedback. Nothing fancy — easy to restyle.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private readonly label: string,
    options: ButtonOptions,
  ) {
    super(scene, x, y);

    const width = options.width ?? 240;
    const height = options.height ?? 46;
    this.normal = options.primary ? 0x1f7a52 : 0x243042;
    this.hover = options.primary ? 0x2fbf80 : 0x3b5578;

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(2, 0xffffff, 0.25);

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setShadow(0, 2, '#00000099', 2);

    this.add([this.bg, this.labelText]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => this.bg.setFillStyle(this.hover));
    this.on('pointerout', () => this.setSelected(this.selected));
    this.on('pointerdown', () => options.onClick());

    // Menus draw above any dimming overlay in their scene.
    this.setDepth(options.depth ?? 300);
    scene.add.existing(this);
  }

  private selected = false;

  /** Highlight for keyboard focus: brighter fill, gold outline, a little bigger. */
  setSelected(selected: boolean): void {
    this.selected = selected;
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(selected ? 3 : 2, selected ? 0xffd166 : 0xffffff, selected ? 1 : 0.25);
    this.labelText.setText((selected ? '▶  ' : '') + this.label);
    this.setScale(selected ? 1.05 : 1);
  }
}

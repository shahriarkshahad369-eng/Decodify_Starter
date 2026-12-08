import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { input } from '@/systems/InputManager';

export interface TouchActions {
  pause: () => void;
  hint: () => void;
  mute: () => void;
}

type HoldAction = 'left' | 'right' | 'jump';

/**
 * On-screen controls for touch devices.
 *
 * - Left side: ◀ ▶ move buttons. Slide your thumb from one to the other to
 *   change direction without lifting it.
 * - Right side: a big jump button (hold for a higher jump; it flips the bits
 *   and advances NPC dialogue, exactly like Space).
 * - Top right, under the HUD: pause, ask ORACLE (H) and mute (M).
 *
 * They talk to the same InputManager as the keyboard, so the player code does
 * not know or care which one is in use.
 */
export class TouchControls {
  private objects: Phaser.GameObjects.GameObject[] = [];

  constructor(
    private scene: Phaser.Scene,
    actions: TouchActions,
  ) {
    scene.input.addPointer(3);

    this.holdButton(84, GAME.HEIGHT - 84, 50, '◀', 'left');
    this.holdButton(204, GAME.HEIGHT - 84, 50, '▶', 'right');
    this.holdButton(GAME.WIDTH - 96, GAME.HEIGHT - 96, 62, '⤒', 'jump');

    this.tapButton(GAME.WIDTH - 40, 92, 26, '❚❚', actions.pause);
    this.tapButton(GAME.WIDTH - 100, 92, 26, '?', actions.hint);
    this.tapButton(GAME.WIDTH - 160, 92, 26, '♪', actions.mute);
  }

  private circle(x: number, y: number, radius: number, glyph: string) {
    const circle = this.scene.add
      .circle(x, y, radius, 0xffffff, 0.18)
      .setStrokeStyle(3, 0xffffff, 0.45)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: false });
    const label = this.scene.add
      .text(x, y, glyph, {
        fontFamily: GAME.FONT,
        fontSize: `${Math.round(radius * 0.75)}px`,
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud)
      .setShadow(0, 2, '#000000aa', 3);
    this.objects.push(circle, label);
    return circle;
  }

  /** A button that is "held" while a finger is on it (move and jump). */
  private holdButton(x: number, y: number, radius: number, glyph: string, action: HoldAction) {
    const circle = this.circle(x, y, radius, glyph);
    const press = (down: boolean) => {
      input.setTouch(action, down);
      circle.setFillStyle(0xffffff, down ? 0.42 : 0.18);
    };
    circle.on('pointerdown', () => press(true));
    // Sliding a finger onto the button presses it, sliding off releases it.
    circle.on('pointerover', (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown) press(true);
    });
    circle.on('pointerup', () => press(false));
    circle.on('pointerout', () => press(false));
    circle.on('pointerupoutside', () => press(false));
  }

  /** A one-shot button (pause, hint, mute). */
  private tapButton(x: number, y: number, radius: number, glyph: string, onTap: () => void) {
    const circle = this.circle(x, y, radius, glyph);
    circle.on('pointerdown', () => {
      circle.setFillStyle(0xffffff, 0.42);
      onTap();
    });
    circle.on('pointerup', () => circle.setFillStyle(0xffffff, 0.18));
    circle.on('pointerout', () => circle.setFillStyle(0xffffff, 0.18));
  }

  destroy(): void {
    input.setTouch('left', false);
    input.setTouch('right', false);
    input.setTouch('jump', false);
    this.objects.forEach((object) => object.destroy());
    this.objects = [];
  }
}

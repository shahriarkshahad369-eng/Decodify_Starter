import type Phaser from 'phaser';
import type { Button } from '@/ui/Button';
import { sfx } from '@/systems/Sfx';

export interface MenuItem {
  button: Button;
  action: () => void;
}

/**
 * Keyboard navigation for a vertical list of buttons: ↑/↓ (or W/S) move the
 * highlight, Enter/Space choose it, and hovering with the mouse moves the
 * highlight too.
 *
 * Keys are read from the window, not Phaser's keyboard: the game's
 * InputManager calls preventDefault on arrows and Space (so the page never
 * scrolls), and Phaser ignores events that were already prevented.
 */
export function addMenuNav(scene: Phaser.Scene, items: MenuItem[], start = 0): void {
  if (items.length === 0) return;
  let selected = start;
  const select = (index: number, sound: boolean): void => {
    selected = (index + items.length) % items.length;
    items.forEach((item, i) => item.button.setSelected(i === selected));
    if (sound) sfx.play('select');
  };

  items.forEach((item, i) => item.button.on('pointerover', () => select(i, false)));
  select(start, false);

  const onKey = (event: KeyboardEvent): void => {
    if (!scene.scene.isActive()) return;
    switch (event.code) {
      case 'ArrowUp':
      case 'KeyW':
        select(selected - 1, true);
        break;
      case 'ArrowDown':
      case 'KeyS':
        select(selected + 1, true);
        break;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space':
        if (!event.repeat) items[selected].action();
        break;
      default:
        break;
    }
  };
  window.addEventListener('keydown', onKey);
  scene.events.once('shutdown', () => window.removeEventListener('keydown', onKey));
}

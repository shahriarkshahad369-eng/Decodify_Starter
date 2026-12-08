import type Phaser from 'phaser';

/**
 * Procedural art for the "Signal Lost" world: circuit tiles, Bit-Flip blocks,
 * data fragments, the cipher gate, relay checkpoints, packet drones and the
 * ORACLE. Everything is drawn on a canvas, so there are no asset licences.
 */
export const SIG = {
  circuit: 'sig-circuit',
  circuitTop: 'sig-circuit-top',
  bit0: 'sig-bit0',
  bit1: 'sig-bit1',
  fragment: 'sig-fragment',
  gate: 'sig-gate',
  relay: 'sig-relay',
  drone: 'sig-drone',
  oracle: 'sig-oracle',
  spark: 'sig-spark',
  chip: 'sig-chip',
} as const;

/** Bit colours, shared with the HUD so the indicator matches the blocks. */
export const BIT_COLORS = { 0: 0x3ff0d0, 1: 0xff4fd8 } as const;
export const BIT_CSS = { 0: '#3ff0d0', 1: '#ff4fd8' } as const;

type Ctx = CanvasRenderingContext2D;

function canvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function frames(scene: Phaser.Scene, key: string, count: number, w: number, h: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) texture.add(i, 0, i * w, 0, w, h);
}

function drawCircuit(ctx: Ctx, top: boolean): void {
  ctx.fillStyle = '#0e1733';
  ctx.fillRect(0, 0, 32, 32);
  ctx.strokeStyle = '#1f3566';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, 31, 31);
  // traces
  ctx.strokeStyle = '#2a5aa8';
  ctx.beginPath();
  ctx.moveTo(4, 26);
  ctx.lineTo(12, 26);
  ctx.lineTo(16, 20);
  ctx.lineTo(28, 20);
  ctx.moveTo(8, 8);
  ctx.lineTo(8, 16);
  ctx.lineTo(20, 16);
  ctx.stroke();
  ctx.fillStyle = '#4fa3ff';
  ctx.fillRect(27, 19, 3, 3);
  ctx.fillRect(7, 7, 3, 3);
  ctx.fillRect(19, 15, 3, 3);
  if (top) {
    ctx.fillStyle = '#3ff0d0';
    ctx.fillRect(0, 0, 32, 3);
    ctx.fillStyle = 'rgba(63, 240, 208, 0.35)';
    ctx.fillRect(0, 3, 32, 2);
  }
}

function drawBit(ctx: Ctx, color: string, glyph: string): void {
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.fillRect(1, 1, 30, 30);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 28, 28);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 32, 3);
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(glyph, 16, 18);
}

function drawFragment(ctx: Ctx): void {
  // A rotated diamond "data shard" with a bright core.
  ctx.save();
  ctx.translate(12, 12);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(-7, -7, 14, 14);
  ctx.fillStyle = '#fff6d6';
  ctx.fillRect(-3, -3, 6, 6);
  ctx.strokeStyle = '#a8701c';
  ctx.lineWidth = 1;
  ctx.strokeRect(-7, -7, 14, 14);
  ctx.restore();
}

function drawGate(ctx: Ctx): void {
  ctx.fillStyle = '#1a0f2e';
  ctx.fillRect(0, 0, 32, 96);
  ctx.strokeStyle = '#ff4fd8';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 30, 94);
  ctx.fillStyle = 'rgba(255, 79, 216, 0.55)';
  for (let y = 6; y < 96; y += 8) ctx.fillRect(4, y, 24, 3);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('?', 16, 52);
}

function drawRelay(ctx: Ctx): void {
  // Frame 0: dormant. Frame 1: online.
  for (let f = 0; f < 2; f++) {
    const ox = f * 32;
    ctx.fillStyle = '#243a66';
    ctx.fillRect(ox + 14, 8, 4, 24);
    ctx.fillStyle = '#3a5a96';
    ctx.fillRect(ox + 8, 28, 16, 4);
    ctx.fillStyle = f === 1 ? '#3ff0d0' : '#56607a';
    ctx.beginPath();
    ctx.arc(ox + 16, 8, 6, 0, Math.PI * 2);
    ctx.fill();
    if (f === 1) {
      ctx.strokeStyle = 'rgba(63, 240, 208, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ox + 16, 8, 10, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }
  }
}

function drawDrone(ctx: Ctx): void {
  for (let f = 0; f < 2; f++) {
    const ox = f * 32;
    // rotor
    ctx.fillStyle = '#9fb4cc';
    if (f === 0) ctx.fillRect(ox + 4, 5, 24, 2);
    else ctx.fillRect(ox + 10, 5, 12, 2);
    ctx.fillRect(ox + 15, 6, 2, 5);
    // hull
    ctx.fillStyle = '#ff6b6b';
    ctx.beginPath();
    ctx.ellipse(ox + 16, 18, 11, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a1f3a';
    ctx.fillRect(ox + 6, 22, 20, 3);
    // eye
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(ox + 10, 14, 12, 6);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(ox + (f === 0 ? 12 : 17), 15, 3, 4);
  }
}

function drawOracle(ctx: Ctx): void {
  // A floating terminal with a single eye.
  ctx.fillStyle = '#2b1d4f';
  ctx.fillRect(4, 6, 24, 20);
  ctx.strokeStyle = '#b48cff';
  ctx.lineWidth = 2;
  ctx.strokeRect(4, 6, 24, 20);
  ctx.fillStyle = '#b48cff';
  ctx.beginPath();
  ctx.arc(16, 16, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(15, 14, 3, 3);
  ctx.fillStyle = '#5a3ea8';
  ctx.fillRect(12, 26, 8, 3);
  ctx.fillRect(9, 29, 14, 2);
}

function drawChip(ctx: Ctx): void {
  // A tiny green microchip worth bonus points.
  ctx.fillStyle = '#c9d6e8';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(2, 6 + i * 5, 3, 2);
    ctx.fillRect(19, 6 + i * 5, 3, 2);
  }
  ctx.fillStyle = '#1f7a4d';
  ctx.fillRect(5, 4, 14, 16);
  ctx.strokeStyle = '#7dffb2';
  ctx.lineWidth = 1;
  ctx.strokeRect(5.5, 4.5, 13, 15);
  ctx.fillStyle = '#7dffb2';
  ctx.fillRect(9, 9, 6, 6);
}

export function createSignalTextures(scene: Phaser.Scene): void {
  canvas(scene, SIG.circuit, 32, 32, (ctx) => drawCircuit(ctx, false));
  canvas(scene, SIG.circuitTop, 32, 32, (ctx) => drawCircuit(ctx, true));
  canvas(scene, SIG.bit0, 32, 32, (ctx) => drawBit(ctx, '#3ff0d0', '0'));
  canvas(scene, SIG.bit1, 32, 32, (ctx) => drawBit(ctx, '#ff4fd8', '1'));
  canvas(scene, SIG.fragment, 24, 24, drawFragment);
  canvas(scene, SIG.gate, 32, 96, drawGate);
  canvas(scene, SIG.relay, 64, 32, drawRelay);
  frames(scene, SIG.relay, 2, 32, 32);
  canvas(scene, SIG.drone, 64, 32, drawDrone);
  frames(scene, SIG.drone, 2, 32, 32);
  canvas(scene, SIG.oracle, 32, 32, drawOracle);
  canvas(scene, SIG.chip, 24, 24, drawChip);
  canvas(scene, SIG.spark, 4, 4, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 4, 4);
  });
}

/**
 * Renders the game's sound effects and music loop to WAV files in
 * public/audio. The notes come from the same tables the in-game synth uses
 * (src/systems/Sfx.ts), so the files and the fallback synth sound alike.
 *
 *   npx tsx scripts/make-audio.ts
 *
 * Output: 22.05 kHz, 16-bit, mono WAV. Everything is original and generated
 * here, so there is no third-party licence to track.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MUSIC_BASS, MUSIC_LEAD, MUSIC_STEP_S, SOUNDS, type Note } from '../src/systems/Sfx';

const RATE = 22050;
const OUT = join(process.cwd(), 'public', 'audio');

function wave(type: OscillatorType, phase: number): number {
  const p = phase - Math.floor(phase);
  switch (type) {
    case 'sine':
      return Math.sin(2 * Math.PI * p);
    case 'triangle':
      return 1 - 4 * Math.abs(p - 0.5);
    case 'sawtooth':
      return 2 * p - 1;
    default:
      return p < 0.5 ? 1 : -1;
  }
}

/** Mix one note into `buf`, matching the Web Audio envelope in Sfx.ts. */
function mix(buf: Float32Array, note: Note, wrap = false): void {
  const start = Math.round((note.at ?? 0) * RATE);
  const count = Math.round(note.len * RATE);
  const vol = note.vol ?? 0.12;
  const to = note.to ?? note.f;
  let phase = 0;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    const f = note.f * Math.pow(to / note.f, t);
    const gain = vol * Math.pow(0.0001 / vol, t);
    phase += f / RATE;
    let index = start + i;
    if (wrap) index %= buf.length;
    if (index < buf.length) buf[index] += wave(note.type ?? 'square', phase) * gain;
  }
}

function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) =>
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2),
  );
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

mkdirSync(OUT, { recursive: true });

for (const [name, notes] of Object.entries(SOUNDS)) {
  const length = Math.max(...notes.map((n) => (n.at ?? 0) + n.len)) + 0.03;
  const buf = new Float32Array(Math.ceil(length * RATE));
  notes.forEach((n) => mix(buf, n));
  writeFileSync(join(OUT, `${name}.wav`), wav(buf));
}

// One seamless bar of music: notes that ring past the end wrap to the start.
const steps = MUSIC_LEAD.length;
const music = new Float32Array(Math.round(steps * MUSIC_STEP_S * RATE));
for (let i = 0; i < steps; i++) {
  const at = i * MUSIC_STEP_S;
  if (MUSIC_BASS[i] > 0)
    mix(
      music,
      { f: MUSIC_BASS[i], at, len: MUSIC_STEP_S * 1.8, type: 'triangle', vol: 0.22 },
      true,
    );
  mix(music, { f: MUSIC_LEAD[i], at, len: MUSIC_STEP_S * 0.8, type: 'square', vol: 0.035 }, true);
}
writeFileSync(join(OUT, 'music.wav'), wav(music));

console.log(`Wrote ${Object.keys(SOUNDS).length + 1} files to public/audio.`);

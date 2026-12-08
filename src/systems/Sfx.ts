/**
 * Synthesised sound effects. No audio files, no licences: every sound is a few
 * oscillator notes built with the Web Audio API at the moment it plays.
 *
 * - The AudioContext is created lazily on the first user gesture, because
 *   browsers block audio before one.
 * - Every call is wrapped so a missing or blocked audio device can never
 *   throw into the game loop.
 * - `M` toggles mute; the choice is saved in localStorage.
 */

export type SfxName =
  | 'jump'
  | 'flip'
  | 'coin'
  | 'fragment'
  | 'stomp'
  | 'hurt'
  | 'die'
  | 'spring'
  | 'gate'
  | 'relay'
  | 'win'
  | 'select'
  | 'denied'
  | 'oracle';

interface Note {
  /** Start frequency, Hz. */
  f: number;
  /** Optional end frequency for a slide, Hz. */
  to?: number;
  /** Start offset, seconds. */
  at?: number;
  /** Length, seconds. */
  len: number;
  type?: OscillatorType;
  vol?: number;
}

const MUTE_KEY = 'decodify.mute.v1';

const SOUNDS: Record<SfxName, Note[]> = {
  jump: [{ f: 330, to: 620, len: 0.11, type: 'square', vol: 0.12 }],
  flip: [
    { f: 880, len: 0.05, type: 'square', vol: 0.08 },
    { f: 1320, at: 0.045, len: 0.06, type: 'square', vol: 0.07 },
  ],
  coin: [
    { f: 988, len: 0.06, type: 'square', vol: 0.1 },
    { f: 1319, at: 0.06, len: 0.1, type: 'square', vol: 0.1 },
  ],
  fragment: [
    { f: 523, len: 0.08, type: 'triangle', vol: 0.2 },
    { f: 784, at: 0.07, len: 0.08, type: 'triangle', vol: 0.2 },
    { f: 1047, at: 0.14, len: 0.16, type: 'triangle', vol: 0.2 },
  ],
  stomp: [{ f: 220, to: 90, len: 0.12, type: 'square', vol: 0.16 }],
  hurt: [{ f: 300, to: 140, len: 0.18, type: 'sawtooth', vol: 0.12 }],
  die: [
    { f: 440, to: 220, len: 0.18, type: 'sawtooth', vol: 0.14 },
    { f: 220, to: 70, at: 0.18, len: 0.32, type: 'sawtooth', vol: 0.14 },
  ],
  spring: [{ f: 200, to: 900, len: 0.2, type: 'triangle', vol: 0.18 }],
  gate: [
    { f: 196, len: 0.14, type: 'square', vol: 0.12 },
    { f: 294, at: 0.12, len: 0.14, type: 'square', vol: 0.12 },
    { f: 392, at: 0.24, len: 0.14, type: 'square', vol: 0.12 },
    { f: 587, at: 0.36, len: 0.3, type: 'square', vol: 0.12 },
  ],
  relay: [
    { f: 660, len: 0.08, type: 'sine', vol: 0.2 },
    { f: 990, at: 0.09, len: 0.18, type: 'sine', vol: 0.2 },
  ],
  win: [
    { f: 523, len: 0.12, type: 'square', vol: 0.1 },
    { f: 659, at: 0.12, len: 0.12, type: 'square', vol: 0.1 },
    { f: 784, at: 0.24, len: 0.12, type: 'square', vol: 0.1 },
    { f: 1047, at: 0.36, len: 0.36, type: 'square', vol: 0.1 },
  ],
  select: [{ f: 660, len: 0.05, type: 'square', vol: 0.08 }],
  denied: [{ f: 140, len: 0.16, type: 'square', vol: 0.12 }],
  oracle: [
    { f: 392, len: 0.12, type: 'sine', vol: 0.14 },
    { f: 523, at: 0.1, len: 0.2, type: 'sine', vol: 0.14 },
  ],
};

/** A tiny looping chiptune: A minor arpeggio over a walking bass, 16 steps. */
const MUSIC_STEP_S = 0.16;
const MUSIC_BASS = [110, 0, 110, 0, 87.31, 0, 87.31, 0, 130.81, 0, 130.81, 0, 98, 0, 123.47, 0];
const MUSIC_LEAD = [
  440, 523.25, 659.25, 523.25, 349.23, 440, 523.25, 440, 523.25, 659.25, 783.99, 659.25, 392,
  493.88, 587.33, 493.88,
];

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private musicNextAt = 0;
  private _muted = false;

  constructor() {
    try {
      this._muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this._muted = false;
    }
    if (typeof window === 'undefined') return;
    const unlock = () => {
      this.ensure();
      this.startMusic();
    };
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('pointerdown', unlock, { once: true });
  }

  get muted(): boolean {
    return this._muted;
  }

  toggleMute(): boolean {
    this._muted = !this._muted;
    try {
      localStorage.setItem(MUTE_KEY, this._muted ? '1' : '0');
    } catch {
      // private mode: mute still works for this session
    }
    if (this.master) this.master.gain.value = this._muted ? 0 : 0.6;
    return this._muted;
  }

  private ensure(): AudioContext | null {
    try {
      if (!this.ctx) {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return null;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this._muted ? 0 : 0.6;
        this.master.connect(this.ctx.destination);
        this.music = this.ctx.createGain();
        this.music.gain.value = 0.35;
        this.music.connect(this.master);
      }
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return this.ctx;
    } catch {
      return null;
    }
  }

  /**
   * Start the background loop. Notes are scheduled slightly ahead on the audio
   * clock by a coarse timer, so the beat stays steady even if a frame hitches.
   */
  startMusic(): void {
    if (this.musicTimer !== null) return;
    const ctx = this.ensure();
    if (!ctx || !this.music) return;
    this.musicNextAt = ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 50);
  }

  /** Duck the music (e.g. while paused). */
  setMusicVolume(volume: number): void {
    if (this.music) this.music.gain.value = Math.max(0, Math.min(1, volume));
  }

  private scheduleMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.music) return;
    try {
      while (this.musicNextAt < ctx.currentTime + 0.25) {
        const i = this.musicStep % 16;
        const at = this.musicNextAt;
        if (MUSIC_BASS[i] > 0) this.tone(MUSIC_BASS[i], at, MUSIC_STEP_S * 1.8, 'triangle', 0.22);
        this.tone(MUSIC_LEAD[i], at, MUSIC_STEP_S * 0.8, 'square', 0.035);
        this.musicStep += 1;
        this.musicNextAt += MUSIC_STEP_S;
      }
    } catch {
      // never let music break the game
    }
  }

  private tone(f: number, at: number, len: number, type: OscillatorType, vol: number): void {
    if (!this.ctx || !this.music) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f, at);
    gain.gain.setValueAtTime(vol, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
    osc.connect(gain);
    gain.connect(this.music);
    osc.start(at);
    osc.stop(at + len + 0.02);
  }

  play(name: SfxName): void {
    if (this._muted || typeof window === 'undefined') return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    try {
      const now = ctx.currentTime;
      for (const note of SOUNDS[name]) {
        const start = now + (note.at ?? 0);
        const end = start + note.len;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = note.type ?? 'square';
        osc.frequency.setValueAtTime(note.f, start);
        if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, end);
        gain.gain.setValueAtTime(note.vol ?? 0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(start);
        osc.stop(end + 0.02);
      }
    } catch {
      // Audio is decoration. Never let it break gameplay.
    }
  }
}

export const sfx = new Sfx();

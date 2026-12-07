// Game sounds, synthesised with Web Audio: no audio files to download or license.
//
// Browsers (iOS above all) only allow sound after the player has touched the page, so
// main.tsx calls sfx.unlock() on the first tap. Until then every sound is silently skipped.

const STORAGE_KEY = 'tile-rush:sound';

/** Notes for the dice settling one by one, rising (C major pentatonic). */
const LOCK_NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

class SoundFx {
  enabled = localStorage.getItem(STORAGE_KEY) !== 'off';
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private listeners = new Set<() => void>();

  /** Create or resume the audio engine. Must run inside a tap or key handler. */
  unlock() {
    const ctx = this.context();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
    if (on) this.unlock();
    this.listeners.forEach((fn) => fn());
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getEnabled = () => this.enabled;

  /** A tile sliding into place: a soft knock. */
  slide() {
    const t = this.now();
    if (t === null) return;
    this.noiseBurst(t, 0.045, 1300 + Math.random() * 400, 1.4, 0.45);
    this.tone(t, 0.08, 'sine', 0.3, 240, 120);
  }

  /** One rattle of the dice in the shaking tray. */
  rattle() {
    const t = this.now();
    if (t === null) return;
    this.noiseBurst(t, 0.025, 2200 + Math.random() * 2400, 4, 0.22);
    if (Math.random() < 0.5) this.noiseBurst(t + 0.03, 0.02, 1800 + Math.random() * 2000, 4, 0.16);
  }

  /** Die number `i` (0–8) settles on its colour. */
  lock(i: number) {
    const t = this.now();
    if (t === null) return;
    this.noiseBurst(t, 0.02, 3000, 2, 0.2);
    this.tone(t, 0.14, 'triangle', 0.22, LOCK_NOTES[i % LOCK_NOTES.length]);
  }

  /** "BẮT ĐẦU!" */
  go() {
    const t = this.now();
    if (t === null) return;
    this.tone(t, 0.16, 'triangle', 0.28, 784);
    this.tone(t + 0.1, 0.4, 'triangle', 0.3, 1175);
  }

  /** DONE pressed but the pattern does not match. */
  wrong() {
    const t = this.now();
    if (t === null) return;
    this.tone(t, 0.24, 'square', 0.09, 170, 110);
  }

  /** Pattern matched. */
  win() {
    const t = this.now();
    if (t === null) return;
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(t + i * 0.08, 0.28, 'triangle', 0.22, f));
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!AC) return null;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.ctx = ctx;
    this.master = master;
    this.noise = noise;
    return ctx;
  }

  /** Current audio time, or null when sound is off or not yet allowed. */
  private now(): number | null {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx.currentTime;
  }

  private envelope(start: number, duration: number, volume: number): GainNode {
    const gain = this.ctx!.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    gain.connect(this.master!);
    return gain;
  }

  private tone(start: number, duration: number, type: OscillatorType, volume: number, freq: number, endFreq?: number) {
    const osc = this.ctx!.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    osc.connect(this.envelope(start, duration, volume));
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  private noiseBurst(start: number, duration: number, freq: number, q: number, volume: number) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx!.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = q;
    src.connect(filter);
    filter.connect(this.envelope(start, duration, volume));
    src.start(start, Math.random() * 0.5);
    src.stop(start + duration + 0.02);
  }
}

export const sfx = new SoundFx();

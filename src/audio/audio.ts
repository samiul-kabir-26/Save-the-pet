type SoundName = 'draw' | 'block' | 'hit' | 'win' | 'lose' | 'click' | 'star';

/**
 * All audio is synthesized with WebAudio: no asset files, no loading, and no
 * copyright concerns. The context is created lazily on the first user gesture so
 * playback never blocks startup.
 */
export class AudioBus {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private muted = false;

  constructor(muted = false) {
    this.muted = muted;
  }

  /** Must be called from a user gesture handler. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.13;
    this.musicGain.connect(this.master);
    this.startMusic();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.02);
    }
    if (!muted) this.startMusic();
  }

  get isMuted(): boolean {
    return this.muted;
  }

  startMusic(): void {
    if (!this.ctx || this.muted || this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => this.tickMusic(), 460);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tickMusic(): void {
    if (!this.ctx || !this.musicGain) return;
    // Gentle 4-bar arpeggio in A minor pentatonic.
    const scale = [440, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25];
    const notes = [0, 2, 4, 3, 2, 4, 5, 4];
    const step = this.musicStep++ % notes.length;
    const freq = scale[notes[step]!]! / 2;
    this.tone(freq, 0.32, 'sine', 0.055, this.musicGain);
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    destination?: AudioNode,
  ): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(destination ?? this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private noise(duration: number, volume: number, filterFreq: number): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const frames = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
  }

  play(name: SoundName): void {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'draw':
        this.tone(520, 0.06, 'triangle', 0.05);
        break;
      case 'block':
        this.noise(0.09, 0.16, 1400);
        break;
      case 'hit':
        this.noise(0.3, 0.3, 900);
        this.tone(120, 0.28, 'sawtooth', 0.12);
        break;
      case 'click':
        this.tone(660, 0.07, 'square', 0.06);
        break;
      case 'star':
        this.tone(880, 0.16, 'sine', 0.1);
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          window.setTimeout(() => this.tone(f, 0.3, 'triangle', 0.11), i * 110);
        });
        break;
      case 'lose':
        [392, 329.63, 261.63].forEach((f, i) => {
          window.setTimeout(() => this.tone(f, 0.34, 'sawtooth', 0.1), i * 130);
        });
        break;
    }
  }
}

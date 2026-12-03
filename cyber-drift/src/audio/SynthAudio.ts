type OscillatorWaveform = OscillatorType;

interface ToneOptions {
  type: OscillatorWaveform;
  freqStart: number;
  freqEnd: number;
  duration: number;
  gain: number;
  delay?: number;
  exponentialFreq?: boolean;
}

interface NoiseOptions {
  duration: number;
  gain: number;
  filterType?: BiquadFilterType;
  filterFreqStart?: number;
  filterFreqEnd?: number;
  delay?: number;
}

/**
 * Procedural Web Audio API synthesizer for cyber-arcade SFX.
 * Safely no-ops in SSR/Node/Vitest environments without Web Audio.
 */
export class SynthAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;

  /**
   * Initializes or resumes the AudioContext on first user gesture.
   */
  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  /**
   * Sets global mute state for all synthesized SFX.
   */
  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  /**
   * Returns whether audio output is muted.
   */
  isMuted(): boolean {
    return this.muted;
  }

  /**
   * Crisp neon pulse laser shot.
   */
  playLaser(): void {
    this.playTone({
      type: 'sawtooth',
      freqStart: 920,
      freqEnd: 210,
      duration: 0.085,
      gain: 0.11,
      exponentialFreq: true,
    });
    this.playTone({
      type: 'triangle',
      freqStart: 1350,
      freqEnd: 420,
      duration: 0.06,
      gain: 0.06,
      exponentialFreq: true,
    });
  }

  /**
   * Metallic spinning saw-blade launch.
   */
  playSaw(): void {
    this.playTone({
      type: 'sawtooth',
      freqStart: 240,
      freqEnd: 460,
      duration: 0.07,
      gain: 0.1,
    });
    this.playTone({
      type: 'square',
      freqStart: 480,
      freqEnd: 190,
      duration: 0.09,
      gain: 0.06,
      delay: 0.04,
      exponentialFreq: true,
    });
  }

  /**
   * Impact tick on enemy hit; critical hits add a bright harmonic ping.
   */
  playHit(isCrit = false): void {
    this.playTone({
      type: 'triangle',
      freqStart: isCrit ? 620 : 340,
      freqEnd: isCrit ? 190 : 120,
      duration: isCrit ? 0.08 : 0.055,
      gain: isCrit ? 0.14 : 0.09,
      exponentialFreq: true,
    });
    if (isCrit) {
      this.playTone({
        type: 'sine',
        freqStart: 1480,
        freqEnd: 2100,
        duration: 0.09,
        gain: 0.1,
      });
    }
  }

  /**
   * Punchy cyber explosion combining a sub-drop and filtered noise burst.
   */
  playExplosion(): void {
    this.playTone({
      type: 'sine',
      freqStart: 150,
      freqEnd: 32,
      duration: 0.32,
      gain: 0.24,
      exponentialFreq: true,
    });
    this.playNoise({
      duration: 0.28,
      gain: 0.2,
      filterType: 'lowpass',
      filterFreqStart: 1400,
      filterFreqEnd: 140,
    });
  }

  /**
   * High-energy phase-dash whoosh.
   */
  playDash(): void {
    this.playTone({
      type: 'triangle',
      freqStart: 220,
      freqEnd: 680,
      duration: 0.13,
      gain: 0.11,
      exponentialFreq: true,
    });
    this.playNoise({
      duration: 0.15,
      gain: 0.13,
      filterType: 'bandpass',
      filterFreqStart: 700,
      filterFreqEnd: 2600,
    });
  }

  /**
   * Ascending crystalline pickup chime scaled by combo step.
   */
  playPickup(comboStep = 0): void {
    const step = Math.max(0, Math.min(14, comboStep));
    const baseFreq = 587.33 * Math.pow(2, step / 12);
    this.playTone({
      type: 'sine',
      freqStart: baseFreq,
      freqEnd: baseFreq * 1.25,
      duration: 0.08,
      gain: 0.1,
    });
    this.playTone({
      type: 'triangle',
      freqStart: baseFreq * 1.5,
      freqEnd: baseFreq * 1.5,
      duration: 0.09,
      gain: 0.06,
      delay: 0.035,
    });
  }

  /**
   * High-tension dual-pulse sniper lock-on warning.
   */
  playSniperWarn(): void {
    this.playTone({
      type: 'square',
      freqStart: 1180,
      freqEnd: 1560,
      duration: 0.075,
      gain: 0.08,
    });
    this.playTone({
      type: 'square',
      freqStart: 1320,
      freqEnd: 1760,
      duration: 0.09,
      gain: 0.08,
      delay: 0.09,
    });
  }

  /**
   * Rising cyber arpeggio on level-up.
   */
  playLevelUp(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone({
        type: 'triangle',
        freqStart: freq,
        freqEnd: freq * 1.02,
        duration: 0.16,
        gain: 0.12,
        delay: idx * 0.065,
      });
    });
  }

  /**
   * Heavy hull-impact crunch when the player takes damage.
   */
  playPlayerHit(): void {
    this.playTone({
      type: 'sawtooth',
      freqStart: 175,
      freqEnd: 52,
      duration: 0.22,
      gain: 0.2,
      exponentialFreq: true,
    });
    this.playNoise({
      duration: 0.14,
      gain: 0.16,
      filterType: 'bandpass',
      filterFreqStart: 950,
      filterFreqEnd: 220,
    });
  }

  /**
   * Ominous two-cycle dreadnought alarm siren for boss waves.
   */
  playBossAlarm(): void {
    for (let i = 0; i < 2; i++) {
      const offset = i * 0.28;
      this.playTone({
        type: 'sawtooth',
        freqStart: 440,
        freqEnd: 220,
        duration: 0.24,
        gain: 0.15,
        delay: offset,
      });
      this.playTone({
        type: 'square',
        freqStart: 220,
        freqEnd: 146.83,
        duration: 0.24,
        gain: 0.09,
        delay: offset,
      });
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') {
      return null;
    }
    if (this.ctx) {
      return this.ctx;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) {
      return null;
    }
    try {
      this.ctx = new AudioCtx();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private playTone(opts: ToneOptions): void {
    if (this.muted) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const startTime = ctx.currentTime + (opts.delay ?? 0);
    const endTime = startTime + Math.max(0.01, opts.duration);

    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = opts.type;
    const fStart = Math.max(1, opts.freqStart);
    const fEnd = Math.max(1, opts.freqEnd);
    osc.frequency.setValueAtTime(fStart, startTime);
    if (opts.exponentialFreq) {
      osc.frequency.exponentialRampToValueAtTime(fEnd, endTime);
    } else {
      osc.frequency.linearRampToValueAtTime(fEnd, endTime);
    }

    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.linearRampToValueAtTime(opts.gain, startTime + 0.006);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, endTime);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(endTime + 0.01);
  }

  private playNoise(opts: NoiseOptions): void {
    if (this.muted) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      return;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const startTime = ctx.currentTime + (opts.delay ?? 0);
    const endTime = startTime + Math.max(0.01, opts.duration);

    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'bandpass';
    const fStart = Math.max(20, opts.filterFreqStart ?? 1000);
    const fEnd = Math.max(20, opts.filterFreqEnd ?? 300);
    filter.frequency.setValueAtTime(fStart, startTime);
    filter.frequency.exponentialRampToValueAtTime(fEnd, endTime);

    const gainNode = ctx.createGain();
    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.linearRampToValueAtTime(opts.gain, startTime + 0.005);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, endTime);

    source.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(ctx.destination);

    source.start(startTime);
    source.stop(endTime + 0.01);
  }
}

export const synthAudio = new SynthAudio();

import type { MusicMood } from '../types/save';
import type { AudioEngine, AudioSettings } from './audioEngine';
import {
  attachCleanup,
  DelayedTeardown,
  disconnectSafe,
  fadeGainDown,
} from './audioUtils';
import {
  GenerativeMusicBackend,
  type MusicBackend,
  type MusicScene,
} from './musicEngine';

export interface ProceduralAudioOptions {
  soundEnabled: boolean;
  breezeEnabled: boolean;
  musicEnabled?: boolean;
  musicMood?: MusicMood;
  createContext?: () => AudioContext | null;
  musicBackend?: MusicBackend;
}

interface BreezeNodes {
  source: AudioBufferSourceNode;
  filter: BiquadFilterNode;
  lfo: OscillatorNode;
  lfoDepth: GainNode;
  gain: GainNode;
}

function defaultCreateContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

export class ProceduralAudioEngine implements AudioEngine {
  private readonly createContext: () => AudioContext | null;
  private readonly music: MusicBackend;
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private breeze: BreezeNodes | null = null;
  private readonly breezeTeardown = new DelayedTeardown();
  private soundEnabled: boolean;
  private breezeEnabled: boolean;
  private musicEnabled: boolean;
  private scene: MusicScene = 'rooftop';
  private readonly pauseReasons = new Set<string>();
  private pauseOpSeq = 0;
  private pendingSuspend: Promise<void> | null = null;
  private disposed = false;

  constructor(options: ProceduralAudioOptions) {
    this.soundEnabled = options.soundEnabled;
    this.breezeEnabled = options.breezeEnabled;
    this.musicEnabled = options.musicEnabled ?? true;
    this.createContext = options.createContext ?? defaultCreateContext;
    this.music = options.musicBackend ?? new GenerativeMusicBackend();
    if (options.musicMood) {
      this.music.setMood(options.musicMood);
    }
  }

  private isPaused(): boolean {
    return this.pauseReasons.size > 0;
  }

  private anyAudioEnabled(): boolean {
    return this.soundEnabled || this.musicEnabled;
  }

  private isResumable(ctx: AudioContext): boolean {
    const state = ctx.state as string;
    return state === 'suspended' || state === 'interrupted';
  }

  unlock(): void {
    if (this.disposed || !this.anyAudioEnabled()) return;
    if (!this.ctx) {
      this.ctx = this.createContext();
    }
    if (!this.ctx || this.ctx.state === 'closed') return;

    const needsResume = this.isResumable(this.ctx) && !this.isPaused();
    const wantBreeze = this.soundEnabled && this.breezeEnabled && !this.isPaused();
    if (!needsResume && Boolean(this.breeze) === wantBreeze && !this.musicEnabled) {
      return;
    }

    if (needsResume) {
      void this.ctx.resume().catch(() => {});
    }
    this.updateBreezeState();
    this.updateMusicState();
  }

  syncSettings(settings: AudioSettings): void {
    const hadAnyEnabled = this.anyAudioEnabled();
    this.soundEnabled = settings.soundEnabled;
    this.breezeEnabled = settings.breezeEnabled;
    this.musicEnabled = settings.musicEnabled;
    if (settings.musicMood) {
      this.music.setMood(settings.musicMood);
    }

    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;

    if (!this.anyAudioEnabled()) {
      this.stopBreeze(0);
      this.music.stop(0);
      if (hadAnyEnabled) {
        void this.ctx.suspend().catch(() => {});
      }
      return;
    }

    if (!this.isPaused() && this.isResumable(this.ctx)) {
      void this.ctx.resume().catch(() => {});
    }
    this.updateBreezeState();
    this.updateMusicState();
  }

  setScene(scene: MusicScene): void {
    this.scene = scene;
    this.music.setScene(scene);
  }

  setPaused(paused: boolean, reason = 'lifecycle'): void {
    const wasPaused = this.isPaused();
    if (paused) {
      this.pauseReasons.add(reason);
    } else {
      this.pauseReasons.delete(reason);
    }
    const nowPaused = this.isPaused();

    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;
    if (nowPaused === wasPaused) return;

    const op = ++this.pauseOpSeq;
    if (nowPaused) {
      this.stopBreeze(0);
      this.music.stop(0);
      const suspendPromise = this.ctx.suspend().catch(() => {});
      this.pendingSuspend = suspendPromise;
      void suspendPromise.finally(() => {
        if (this.pendingSuspend === suspendPromise) {
          this.pendingSuspend = null;
        }
      });
      return;
    }

    const resumeAudio = () => {
      if (
        this.disposed ||
        this.isPaused() ||
        !this.anyAudioEnabled() ||
        !this.ctx ||
        this.ctx.state === 'closed'
      ) {
        return;
      }
      if (this.isResumable(this.ctx)) {
        void this.ctx.resume().catch(() => {});
      }
      this.updateBreezeState();
      this.updateMusicState();
    };

    if (this.pendingSuspend) {
      const waitFor = this.pendingSuspend;
      // Start immediately if context is already resumable, and re-verify once in-flight suspend settles
      resumeAudio();
      void waitFor.then(() => {
        if (this.pauseOpSeq === op) {
          resumeAudio();
        }
      });
    } else {
      resumeAudio();
    }
  }

  private getReadyContext(): AudioContext | null {
    if (this.disposed || this.isPaused() || !this.soundEnabled) return null;
    if (!this.ctx || this.ctx.state === 'closed') return null;
    if (this.isResumable(this.ctx)) {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const length = Math.max(1, Math.floor(ctx.sampleRate * 2.0));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private stopBreeze(fadeSec = 0.06): void {
    if (fadeSec <= 0) {
      this.breezeTeardown.flush();
    }
    if (!this.breeze) return;
    const nodes = this.breeze;
    this.breeze = null;

    const cleanup = () => {
      try {
        nodes.source.stop();
      } catch {
        // Ignore already stopped source
      }
      try {
        nodes.lfo.stop();
      } catch {
        // Ignore already stopped LFO
      }
      for (const n of [nodes.source, nodes.filter, nodes.lfo, nodes.lfoDepth, nodes.gain]) {
        disconnectSafe(n);
      }
    };

    if (this.ctx && this.ctx.state !== 'closed' && fadeSec > 0) {
      fadeGainDown(nodes.gain.gain, this.ctx.currentTime, fadeSec);
      this.breezeTeardown.schedule(Math.ceil(fadeSec * 1000) + 20, cleanup);
    } else {
      this.breezeTeardown.flush();
      cleanup();
    }
  }

  private updateBreezeState(): void {
    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;
    const wantBreeze = this.soundEnabled && this.breezeEnabled && !this.isPaused();

    if (!wantBreeze) {
      this.stopBreeze(0.06);
      return;
    }

    const now = this.ctx.currentTime;
    if (!this.breeze) {
      const source = this.ctx.createBufferSource();
      source.buffer = this.ensureNoiseBuffer(this.ctx);
      source.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);
      filter.Q.setValueAtTime(0.7, now);

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(0.11, now);
      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.setValueAtTime(110, now);
      lfo.connect(lfoDepth);
      lfoDepth.connect(filter.frequency);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.setTargetAtTime(0.032, now, 0.25);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      source.start(now);
      lfo.start(now);

      this.breeze = { source, filter, lfo, lfoDepth, gain };
    }
  }

  private updateMusicState(): void {
    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;
    const wantMusic = this.musicEnabled && !this.isPaused();
    if (!wantMusic) {
      this.music.stop(0.35);
      return;
    }
    this.music.start(this.ctx, this.ctx.destination, this.scene);
  }

  private scheduleTone(
    ctx: AudioContext,
    opts: {
      type?: OscillatorType;
      start: number;
      freq: number;
      endFreq?: number;
      endFreqAt?: number;
      peak: number;
      attack: number;
      release: number;
      stopAfter: number;
    },
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(opts.freq, opts.start);
    if (opts.endFreq !== undefined && opts.endFreqAt !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(opts.endFreq, opts.start + opts.endFreqAt);
    }
    gain.gain.setValueAtTime(0.001, opts.start);
    gain.gain.linearRampToValueAtTime(opts.peak, opts.start + opts.attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, opts.start + opts.release);
    osc.connect(gain);
    gain.connect(ctx.destination);
    attachCleanup(osc, [osc, gain]);
    osc.start(opts.start);
    osc.stop(opts.start + opts.stopAfter);
  }

  private scheduleNoiseBurst(
    ctx: AudioContext,
    opts: {
      start: number;
      offset?: number;
      filterType: BiquadFilterType;
      freq: number;
      freqRamps?: Array<[number, number]>;
      q?: number;
      peak: number;
      attack?: number;
      decay: number;
      duration: number;
    },
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType;
    filter.frequency.setValueAtTime(opts.freq, opts.start);
    if (opts.freqRamps) {
      for (const [targetFreq, dt] of opts.freqRamps) {
        filter.frequency.exponentialRampToValueAtTime(targetFreq, opts.start + dt);
      }
    }
    if (opts.q !== undefined) {
      filter.Q.setValueAtTime(opts.q, opts.start);
    }
    const gain = ctx.createGain();
    if (opts.attack !== undefined) {
      gain.gain.setValueAtTime(0.001, opts.start);
      gain.gain.linearRampToValueAtTime(opts.peak, opts.start + opts.attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, opts.start + opts.decay);
    } else {
      gain.gain.setValueAtTime(opts.peak, opts.start);
      gain.gain.exponentialRampToValueAtTime(0.001, opts.start + opts.decay);
    }
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    attachCleanup(noise, [noise, filter, gain]);
    noise.start(opts.start, opts.offset ?? Math.random() * 0.5, opts.duration);
  }

  playFill(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    this.scheduleTone(ctx, {
      start: now,
      freq: 188 * jitter,
      endFreq: 132 * jitter,
      endFreqAt: 0.055,
      peak: 0.11,
      attack: 0.006,
      release: 0.065,
      stopAfter: 0.07,
    });
    this.scheduleNoiseBurst(ctx, {
      start: now,
      filterType: 'lowpass',
      freq: 720 * jitter,
      peak: 0.055,
      decay: 0.04,
      duration: 0.045,
    });
  }

  playCross(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const jitter = 0.97 + Math.random() * 0.06;
    this.scheduleNoiseBurst(ctx, {
      start: ctx.currentTime,
      filterType: 'bandpass',
      freq: 920 * jitter,
      q: 2.6,
      peak: 0.075,
      decay: 0.026,
      duration: 0.03,
    });
  }

  playErase(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    this.scheduleNoiseBurst(ctx, {
      start: ctx.currentTime,
      filterType: 'bandpass',
      freq: 520,
      q: 1.1,
      peak: 0.045,
      decay: 0.05,
      duration: 0.055,
    });
  }

  playSoftReject(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    this.scheduleTone(ctx, {
      type: 'triangle',
      start: ctx.currentTime,
      freq: 118,
      endFreq: 84,
      endFreqAt: 0.11,
      peak: 0.085,
      attack: 0.01,
      release: 0.12,
      stopAfter: 0.13,
    });
  }

  playLineComplete(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 495].forEach((freq, idx) => {
      this.scheduleTone(ctx, {
        start: now + idx * 0.045,
        freq,
        peak: 0.055,
        attack: 0.015,
        release: 0.24,
        stopAfter: 0.26,
      });
    });
  }

  playRinseWave(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.scheduleNoiseBurst(ctx, {
      start: now,
      offset: 0,
      filterType: 'lowpass',
      freq: 280,
      freqRamps: [
        [1400, 0.34],
        [340, 0.82],
      ],
      peak: 0.14,
      attack: 0.24,
      decay: 0.86,
      duration: 0.9,
    });
    [293.66, 369.99, 440.0].forEach((freq, idx) => {
      this.scheduleTone(ctx, {
        start: now + 0.14 + idx * 0.075,
        freq,
        peak: 0.052,
        attack: 0.04,
        release: 0.56,
        stopAfter: 0.58,
      });
    });
  }

  playStoryDiscover(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440.0, 587.33].forEach((freq, idx) => {
      this.scheduleTone(ctx, {
        start: now + idx * 0.11,
        freq,
        peak: 0.068,
        attack: 0.02,
        release: 0.52,
        stopAfter: 0.55,
      });
    });
  }

  playPieceHang(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    this.scheduleNoiseBurst(ctx, {
      start: now,
      offset: 0.1,
      filterType: 'bandpass',
      freq: 1350,
      q: 3.2,
      peak: 0.11,
      decay: 0.032,
      duration: 0.038,
    });
    [293.66, 369.99, 440.0, 587.33].forEach((freq, idx) => {
      this.scheduleTone(ctx, {
        start: now + 0.09 + idx * 0.095,
        freq,
        peak: 0.058,
        attack: 0.03,
        release: 0.72,
        stopAfter: 0.75,
      });
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopBreeze(0);
    this.breezeTeardown.flush();
    this.music.dispose();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

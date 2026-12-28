import type { UserSettings } from '../types/save';
import type { AudioEngine } from './audioEngine';

export interface ProceduralAudioOptions {
  soundEnabled: boolean;
  breezeEnabled: boolean;
  createContext?: () => AudioContext | null;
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

function attachCleanup(node: OscillatorNode | AudioBufferSourceNode, nodes: AudioNode[]): void {
  const prev = node.onended;
  node.onended = (ev: Event) => {
    if (typeof prev === 'function') prev.call(node, ev);
    for (const n of nodes) {
      try {
        n.disconnect();
      } catch {
        // Ignore already disconnected nodes
      }
    }
  };
}

export class ProceduralAudioEngine implements AudioEngine {
  private readonly createContext: () => AudioContext | null;
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private breeze: BreezeNodes | null = null;
  private soundEnabled: boolean;
  private breezeEnabled: boolean;
  private paused = false;
  private disposed = false;

  constructor(options: ProceduralAudioOptions) {
    this.soundEnabled = options.soundEnabled;
    this.breezeEnabled = options.breezeEnabled;
    this.createContext = options.createContext ?? defaultCreateContext;
  }

  unlock(): void {
    if (this.disposed || !this.soundEnabled) return;
    if (!this.ctx) {
      this.ctx = this.createContext();
    }
    if (!this.ctx || this.ctx.state === 'closed') return;

    if (this.ctx.state === 'suspended' && !this.paused) {
      void this.ctx.resume().catch(() => {});
    }
    this.updateBreezeState();
  }

  syncSettings(settings: Pick<UserSettings, 'soundEnabled' | 'breezeEnabled'>): void {
    const wasEnabled = this.soundEnabled;
    this.soundEnabled = settings.soundEnabled;
    this.breezeEnabled = settings.breezeEnabled;

    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;

    if (!this.soundEnabled) {
      this.stopBreeze();
      if (wasEnabled && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
      return;
    }

    if (!this.paused && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.updateBreezeState();
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;
    if (paused) {
      this.stopBreeze();
      if (this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.soundEnabled) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.updateBreezeState();
    }
  }

  private getReadyContext(): AudioContext | null {
    if (this.disposed || this.paused || !this.soundEnabled) return null;
    if (!this.ctx || this.ctx.state === 'closed') return null;
    if (this.ctx.state === 'suspended') {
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

  private stopBreeze(): void {
    if (!this.breeze) return;
    const nodes = this.breeze;
    this.breeze = null;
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
      try {
        n.disconnect();
      } catch {
        // Ignore already disconnected
      }
    }
  }

  private updateBreezeState(): void {
    if (!this.ctx || this.disposed || this.ctx.state === 'closed') return;
    const wantBreeze = this.soundEnabled && this.breezeEnabled && !this.paused;

    if (!wantBreeze) {
      this.stopBreeze();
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

  playFill(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.96 + Math.random() * 0.08;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(188 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(132 * jitter, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    attachCleanup(osc, [osc, gain]);
    osc.start(now);
    osc.stop(now + 0.07);

    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720 * jitter, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.055, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    attachCleanup(noise, [noise, filter, nGain]);
    noise.start(now, Math.random() * 0.5, 0.045);
  }

  playCross(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const jitter = 0.97 + Math.random() * 0.06;

    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(920 * jitter, now);
    filter.Q.setValueAtTime(2.6, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.026);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    attachCleanup(noise, [noise, filter, gain]);
    noise.start(now, Math.random() * 0.5, 0.03);
  }

  playErase(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.setValueAtTime(1.1, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    attachCleanup(noise, [noise, filter, gain]);
    noise.start(now, Math.random() * 0.5, 0.055);
  }

  playSoftReject(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(84, now + 0.11);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    attachCleanup(osc, [osc, gain]);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playLineComplete(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [330, 495];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.045;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.055, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      attachCleanup(osc, [osc, gain]);
      osc.start(t0);
      osc.stop(t0 + 0.26);
    });
  }

  playRinseWave(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.ensureNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.34);
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.82);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.14, now + 0.24);
    nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.86);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    attachCleanup(noise, [noise, filter, nGain]);
    noise.start(now, 0, 0.9);

    const triad = [293.66, 369.99, 440.0];
    triad.forEach((freq, idx) => {
      const t0 = now + 0.14 + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.052, t0 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.56);
      osc.connect(gain);
      gain.connect(ctx.destination);
      attachCleanup(osc, [osc, gain]);
      osc.start(t0);
      osc.stop(t0 + 0.58);
    });
  }

  playStoryDiscover(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [440.0, 587.33];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.068, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.52);
      osc.connect(gain);
      gain.connect(ctx.destination);
      attachCleanup(osc, [osc, gain]);
      osc.start(t0);
      osc.stop(t0 + 0.55);
    });
  }

  playPieceHang(): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const snap = ctx.createBufferSource();
    snap.buffer = this.ensureNoiseBuffer(ctx);
    const snapFilter = ctx.createBiquadFilter();
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(1350, now);
    snapFilter.Q.setValueAtTime(3.2, now);
    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.11, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    snap.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(ctx.destination);
    attachCleanup(snap, [snap, snapFilter, snapGain]);
    snap.start(now, 0.1, 0.038);

    const chord = [293.66, 369.99, 440.0, 587.33];
    chord.forEach((freq, idx) => {
      const t0 = now + 0.09 + idx * 0.095;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.058, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.72);
      osc.connect(gain);
      gain.connect(ctx.destination);
      attachCleanup(osc, [osc, gain]);
      osc.start(t0);
      osc.stop(t0 + 0.75);
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.stopBreeze();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
